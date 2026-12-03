import { NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabaseAdmin';
import { CLIENT_COOKIE_NAME, getClientSessionFromCookies, getCookieOptions } from '@/lib/portalAuth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getClientSessionFromCookies();
  if (!session) {
    return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { success: false, message: 'Portal database is not configured.' },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();

    const { data: client, error: clientError } = await supabase
      .from('portal_clients')
      .select('id, company_name, username, iso_standard, contact_person, is_active')
      .eq('id', session.clientId)
      .maybeSingle();

    if (clientError) {
      return NextResponse.json({ success: false, message: clientError.message }, { status: 500 });
    }

    if (!client || !client.is_active) {
      const res = NextResponse.json(
        { success: false, authenticated: false, message: 'Account is inactive or removed.' },
        { status: 401 }
      );
      res.cookies.set(CLIENT_COOKIE_NAME, '', getCookieOptions(0));
      return res;
    }

    const { data: documents, error: docsError } = await supabase
      .from('client_documents')
      .select('id, title, category, version, file_name, file_size, mime_type, uploaded_at')
      .eq('client_id', client.id)
      .order('uploaded_at', { ascending: false });

    if (docsError) {
      return NextResponse.json({ success: false, message: docsError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      authenticated: true,
      client: {
        id: client.id,
        companyName: client.company_name,
        username: client.username,
        isoStandard: client.iso_standard,
        contactPerson: client.contact_person,
      },
      documents: documents || [],
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}
