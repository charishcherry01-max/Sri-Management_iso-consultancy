import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const DOCUMENTS_BUCKET = 'client-documents';

function getSupabaseEnv() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, serviceKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, serviceKey } = getSupabaseEnv();
  return Boolean(url && serviceKey && url.startsWith('http'));
}

let cachedAdminClient: SupabaseClient | null = null;
let cachedKeySignature = '';

/**
 * Server-only Supabase admin client using the service_role key.
 * Never import this module into client components.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const { url, serviceKey } = getSupabaseEnv();

  if (!url || !serviceKey) {
    throw new Error(
      'Supabase is not configured yet. Please add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to your environment variables.'
    );
  }

  const signature = `${url}:${serviceKey.slice(0, 12)}`;
  if (!cachedAdminClient || cachedKeySignature !== signature) {
    cachedAdminClient = createClient(url, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    cachedKeySignature = signature;
  }

  return cachedAdminClient;
}
