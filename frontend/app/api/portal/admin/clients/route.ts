import { NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabaseAdmin';
import { getAdminSessionFromCookies, hashPassword } from '@/lib/portalAuth';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!getAdminSessionFromCookies()) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { success: false, message: 'Supabase is not configured yet.' },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: clients, error } = await supabase
      .from('portal_clients')
      .select('id, company_name, username, iso_standard, contact_person, is_active, created_at, last_login_at')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    const { data: docs } = await supabase
      .from('client_documents')
      .select('client_id');

    const countMap = new Map<string, number>();
    (docs || []).forEach((d: { client_id: string }) => {
      countMap.set(d.client_id, (countMap.get(d.client_id) || 0) + 1);
    });

    const enriched = (clients || []).map((c: any) => ({
      ...c,
      document_count: countMap.get(c.id) || 0,
    }));

    return NextResponse.json({ success: true, data: enriched });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to fetch clients' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!getAdminSessionFromCookies()) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { success: false, message: 'Supabase is not configured yet.' },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const isoStandard =
      typeof body.isoStandard === 'string' && body.isoStandard.trim()
        ? body.isoStandard.trim()
        : 'ISO 9001:2015';
    const contactPerson =
      typeof body.contactPerson === 'string' ? body.contactPerson.trim() : '';

    if (!companyName || !username || !password) {
      return NextResponse.json(
        { success: false, message: 'Company name, username, and password are required.' },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Username must be 3–40 characters and contain only lowercase letters, numbers, dots, underscores, or hyphens.',
        },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Password must be at least 6 characters long.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const passwordHash = hashPassword(password);

    const { data, error } = await supabase
      .from('portal_clients')
      .insert({
        company_name: companyName,
        username,
        password_hash: passwordHash,
        iso_standard: isoStandard,
        contact_person: contactPerson || null,
        is_active: true,
      })
      .select('id, company_name, username, iso_standard, contact_person, is_active, created_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { success: false, message: `Username "${username}" is already taken.` },
          { status: 409 }
        );
      }
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { success: true, data: { ...data, document_count: 0 } },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to create client' },
      { status: 500 }
    );
  }
}
