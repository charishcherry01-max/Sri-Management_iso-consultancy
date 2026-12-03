import crypto from 'crypto';
import { cookies } from 'next/headers';

export const CLIENT_COOKIE_NAME = 'sri_client_portal_session';
export const ADMIN_COOKIE_NAME = 'sri_admin_portal_session';

const CLIENT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface ClientSessionPayload {
  role: 'client';
  clientId: string;
  username: string;
  companyName: string;
  exp: number;
}

export interface AdminSessionPayload {
  role: 'admin';
  exp: number;
}

type SessionPayload = ClientSessionPayload | AdminSessionPayload;

function getSessionSecret(): string {
  return (
    process.env.PORTAL_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.ADMIN_PIN ||
    process.env.NOTICE_PIN ||
    'sri-management-dev-portal-secret'
  );
}

/**
 * Hashes a client password using Node's built-in scrypt with a random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash in constant time.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;

  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;

  return crypto.timingSafeEqual(derived, expected);
}

/**
 * Signs a session payload with HMAC-SHA256.
 */
export function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token and checks expiry.
 */
export function verifySessionToken<T extends SessionPayload>(
  token: string | undefined,
  expectedRole: T['role']
): T | null {
  if (!token) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
    if (!parsed || parsed.role !== expectedRole || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createClientSessionToken(client: {
  id: string;
  username: string;
  company_name: string;
}): string {
  return signSessionToken({
    role: 'client',
    clientId: client.id,
    username: client.username,
    companyName: client.company_name,
    exp: Date.now() + CLIENT_SESSION_TTL_MS,
  });
}

export function createAdminSessionToken(): string {
  return signSessionToken({
    role: 'admin',
    exp: Date.now() + ADMIN_SESSION_TTL_MS,
  });
}

export function getClientSessionFromCookies(): ClientSessionPayload | null {
  const token = cookies().get(CLIENT_COOKIE_NAME)?.value;
  return verifySessionToken<ClientSessionPayload>(token, 'client');
}

export function getAdminSessionFromCookies(): AdminSessionPayload | null {
  const token = cookies().get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken<AdminSessionPayload>(token, 'admin');
}

export function getValidAdminPin(): string {
  return process.env.ADMIN_PIN || process.env.NOTICE_PIN || '1234';
}

export function getCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}
