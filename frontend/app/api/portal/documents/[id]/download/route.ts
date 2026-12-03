import { NextResponse } from 'next/server';
import { DOCUMENTS_BUCKET, getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabaseAdmin';
import { getClientSessionFromCookies } from '@/lib/portalAuth';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = getClientSessionFromCookies();
  if (!session) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ success: false, message: 'Storage not configured.' }, { status: 503 });
  }

  try {
    const supabase = getSupabaseAdmin();

    // Verify client is still active
    const { data: client } = await supabase
      .from('portal_clients')
      .select('id, is_active')
      .eq('id', session.clientId)
      .maybeSingle();

    if (!client || !client.is_active) {
      return NextResponse.json({ success: false, message: 'Account inactive' }, { status: 403 });
    }

    // Strictly verify the requested document belongs to THIS logged-in client
    const { data: doc, error: docError } = await supabase
      .from('client_documents')
      .select('id, client_id, file_name, file_path')
      .eq('id', params.id)
      .eq('client_id', session.clientId)
      .maybeSingle();

    if (docError || !doc) {
      return NextResponse.json({ success: false, message: 'Document not found' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode') === 'view' ? 'view' : 'download';

    const { data: signed, error: signError } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .createSignedUrl(doc.file_path, 60, mode === 'download' ? { download: doc.file_name } : undefined);

    if (signError || !signed?.signedUrl) {
      return NextResponse.json(
        { success: false, message: signError?.message || 'Could not generate secure link.' },
        { status: 500 }
      );
    }

    return NextResponse.redirect(signed.signedUrl);
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}
