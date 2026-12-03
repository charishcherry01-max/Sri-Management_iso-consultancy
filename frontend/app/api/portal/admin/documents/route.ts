import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { DOCUMENTS_BUCKET, getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabaseAdmin';
import { getAdminSessionFromCookies } from '@/lib/portalAuth';

export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.csv',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
]);

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

function sanitizeFileName(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
}

export async function GET(request: Request) {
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
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get('clientId');

    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('client_documents')
      .select('id, client_id, title, category, version, file_name, file_size, mime_type, uploaded_at')
      .order('uploaded_at', { ascending: false });

    if (clientId) {
      query = query.eq('client_id', clientId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: data || [] });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to load documents' },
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
    const formData = await request.formData();
    const clientId = String(formData.get('clientId') || '').trim();
    const title = String(formData.get('title') || '').trim();
    const category = String(formData.get('category') || 'Manuals').trim();
    const version = String(formData.get('version') || 'Rev 1.0').trim() || 'Rev 1.0';
    const file = formData.get('file');

    if (!clientId || !title || !(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: 'Client, document title, and file are required.' },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, message: 'File size must be between 1 byte and 25 MB.' },
        { status: 400 }
      );
    }

    const ext = getExtension(file.name);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unsupported file type. Allowed: PDF, Word, Excel, PowerPoint, CSV, TXT, PNG, JPG.',
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Ensure client exists
    const { data: client } = await supabase
      .from('portal_clients')
      .select('id')
      .eq('id', clientId)
      .maybeSingle();

    if (!client) {
      return NextResponse.json({ success: false, message: 'Client not found.' }, { status: 404 });
    }

    const safeName = sanitizeFileName(file.name);
    const storagePath = `${clientId}/${crypto.randomUUID()}-${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { success: false, message: `Storage upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: docRecord, error: dbError } = await supabase
      .from('client_documents')
      .insert({
        client_id: clientId,
        title,
        category,
        version,
        file_name: file.name,
        file_path: storagePath,
        file_size: file.size,
        mime_type: file.type || 'application/octet-stream',
      })
      .select('id, client_id, title, category, version, file_name, file_size, mime_type, uploaded_at')
      .single();

    if (dbError) {
      // Rollback storage upload if DB insert fails
      await supabase.storage.from(DOCUMENTS_BUCKET).remove([storagePath]);
      return NextResponse.json(
        { success: false, message: `Database error: ${dbError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data: docRecord }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Upload failed' },
      { status: 500 }
    );
  }
}
