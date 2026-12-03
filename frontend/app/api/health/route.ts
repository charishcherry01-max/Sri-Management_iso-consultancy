import { NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

/**
 * Lightweight health check endpoint.
 * Also called on a schedule (e.g. Vercel Cron) to keep Supabase Free Tier active 24/7.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        supabase: 'not_configured',
        message: 'Supabase environment variables are missing.',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const { count, error } = await supabase
      .from('portal_clients')
      .select('id', { count: 'exact', head: true });

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          supabase: 'error',
          message: error.message,
          timestamp: new Date().toISOString(),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      supabase: 'connected',
      clientsCount: count ?? 0,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        supabase: 'error',
        message: err?.message || 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
