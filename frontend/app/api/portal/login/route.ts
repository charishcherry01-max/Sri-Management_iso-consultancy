import { NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabaseAdmin';
import {
  CLIENT_COOKIE_NAME,
  createClientSessionToken,
  getCookieOptions,
  verifyPassword,
} from '@/lib/portalAuth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`portal_login_${ip}`, {
      limit: 10,
      windowMs: 10 * 60 * 1000,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: `Too many login attempts. Please wait ${rate.retryAfterSec || 60} seconds and try again.`,
        },
        { status: 429 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        {
          success: false,
          message: 'Client portal database is not configured yet. Please contact support.',
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const rawUsername = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!rawUsername || !password) {
      return NextResponse.json(
        { success: false, message: 'Please enter both username and password.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: client, error } = await supabase
      .from('portal_clients')
      .select('id, company_name, username, password_hash, iso_standard, contact_person, is_active')
      .eq('username', rawUsername)
      .maybeSingle();

    if (error) {
      console.error('Portal login query error:', error);
      return NextResponse.json(
        { success: false, message: 'Unable to verify credentials right now.' },
        { status: 500 }
      );
    }

    if (!client || !verifyPassword(password, client.password_hash)) {
      return NextResponse.json(
        { success: false, message: 'Invalid username or password.' },
        { status: 401 }
      );
    }

    if (!client.is_active) {
      return NextResponse.json(
        {
          success: false,
          message: 'This client account is currently paused. Please contact Sri Management.',
        },
        { status: 403 }
      );
    }

    // Update last_login_at (non-blocking if it fails)
    await supabase
      .from('portal_clients')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', client.id);

    const token = createClientSessionToken(client);
    const response = NextResponse.json({
      success: true,
      client: {
        id: client.id,
        companyName: client.company_name,
        username: client.username,
        isoStandard: client.iso_standard,
        contactPerson: client.contact_person,
      },
    });

    response.cookies.set(CLIENT_COOKIE_NAME, token, getCookieOptions(7 * 24 * 60 * 60));
    return response;
  } catch (err: any) {
    console.error('Portal login error:', err);
    return NextResponse.json(
      { success: false, message: 'Server error while signing in.' },
      { status: 500 }
    );
  }
}
