import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  getAdminSessionFromCookies,
  getCookieOptions,
  getValidAdminPin,
} from '@/lib/portalAuth';
import { isSupabaseConfigured } from '@/lib/supabaseAdmin';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getAdminSessionFromCookies();
  return NextResponse.json({
    success: true,
    authenticated: Boolean(session),
    supabaseConfigured: isSupabaseConfigured(),
  });
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`portal_admin_auth_${ip}`, {
      limit: 10,
      windowMs: 10 * 60 * 1000,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: `Too many PIN attempts. Please wait ${rate.retryAfterSec || 60} seconds.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const pin = typeof body.pin === 'string' ? body.pin : '';
    const validPin = getValidAdminPin();

    const pinBuf = Buffer.from(pin);
    const validBuf = Buffer.from(validPin);
    const matches =
      pinBuf.length === validBuf.length && crypto.timingSafeEqual(pinBuf, validBuf);

    if (!matches) {
      return NextResponse.json(
        { success: false, message: 'Incorrect Staff PIN.' },
        { status: 401 }
      );
    }

    const token = createAdminSessionToken();
    const response = NextResponse.json({
      success: true,
      supabaseConfigured: isSupabaseConfigured(),
    });
    response.cookies.set(ADMIN_COOKIE_NAME, token, getCookieOptions(12 * 60 * 60));
    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Auth error' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(ADMIN_COOKIE_NAME, '', getCookieOptions(0));
  return response;
}
