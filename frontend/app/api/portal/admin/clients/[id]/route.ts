import { NextResponse } from 'next/server';
import { DOCUMENTS_BUCKET, getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabaseAdmin';
import { getAdminSessionFromCookies, hashPassword } from '@/lib/portalAuth';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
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
    const updates: Record<string, any> = {};

    if (typeof body.is_active === 'boolean') {
      updates.is_active = body.is_active;
    }
    if (typeof body.company_name === 'string' && body.company_name.trim()) {
      updates.company_name = body.company_name.trim();
    }
    if (typeof body.iso_standard === 'string' && body.iso_standard.trim()) {
      updates.iso_standard = body.iso_standard.trim();
    }
    if (typeof body.contact_person === 'string') {
      updates.contact_person = body.contact_person.trim() || null;
    }
    if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { success: false, message: 'New password must be at least 6 characters.' },
          { status: 400 }
        );
      }
      updates.password_hash = hashPassword(body.newPassword);
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ success: false, message: 'No updates provided.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('portal_clients')
      .update(updates)
      .eq('id', params.id)
      .select('id, company_name, username, iso_standard, contact_person, is_active, created_at, last_login_at')
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to update client' },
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
    return NextResponse.json(
      { success: false, message: 'Supabase is not configured yet.' },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();

    // Clean up all storage files owned by this client first
    const { data: docs } = await supabase
      .from('client_documents')
      .select('file_path')
      .eq('client_id', params.id);

    if (docs && docs.length > 0) {
      const paths = docs.map((d: { file_path: string }) => d.file_path);
      await supabase.storage.from(DOCUMENTS_BUCKET).remove(paths);
    }

    const { error } = await supabase.from('portal_clients').delete().eq('id', params.id);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to delete client' },
      { status: 500 }
    );
  }
}
