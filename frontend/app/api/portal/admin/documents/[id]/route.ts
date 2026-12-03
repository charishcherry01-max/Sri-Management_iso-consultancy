import { NextResponse } from 'next/server';
import { DOCUMENTS_BUCKET, getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabaseAdmin';
import { getAdminSessionFromCookies } from '@/lib/portalAuth';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  if (!getAdminSessionFromCookies()) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ success: false, message: 'Storage not configured.' }, { status: 503 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: doc, error } = await supabase
      .from('client_documents')
      .select('id, file_name, file_path')
      .eq('id', params.id)
      .maybeSingle();

    if (error || !doc) {
      return NextResponse.json({ success: false, message: 'Document not found' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode') === 'view' ? 'view' : 'download';

    const { data: signed, error: signError } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .createSignedUrl(doc.file_path, 60, mode === 'download' ? { download: doc.file_name } : undefined);

    if (signError || !signed?.signedUrl) {
      return NextResponse.json(
        { success: false, message: signError?.message || 'Failed to generate download link' },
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

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  if (!getAdminSessionFromCookies()) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ success: false, message: 'Storage not configured.' }, { status: 503 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: doc, error: fetchError } = await supabase
      .from('client_documents')
      .select('id, file_path')
      .eq('id', params.id)
      .maybeSingle();

    if (fetchError || !doc) {
      return NextResponse.json({ success: false, message: 'Document not found' }, { status: 404 });
    }

    await supabase.storage.from(DOCUMENTS_BUCKET).remove([doc.file_path]);

    const { error: deleteError } = await supabase
      .from('client_documents')
      .delete()
      .eq('id', params.id);

    if (deleteError) {
      return NextResponse.json({ success: false, message: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Delete failed' },
      { status: 500 }
    );
  }
}
