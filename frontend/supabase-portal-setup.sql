-- Run this script once in your Supabase Dashboard -> SQL Editor

-- 1. Clients table (each client gets a specific username & hashed password)
create table if not exists public.portal_clients (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  username text not null unique,
  password_hash text not null,
  iso_standard text not null default 'ISO 9001:2015',
  contact_person text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create index if not exists idx_portal_clients_username on public.portal_clients (username);

-- 2. Documents table (Manuals, SOPs, Forms, Audit Reports per client)
create table if not exists public.client_documents (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.portal_clients(id) on delete cascade,
  title text not null,
  category text not null default 'SOPs',
  version text not null default 'Rev 1.0',
  file_name text not null,
  file_path text not null,
  file_size bigint not null default 0,
  mime_type text,
  uploaded_at timestamptz not null default now()
);

create index if not exists idx_client_documents_client_id on public.client_documents (client_id);

-- 3. Lock down direct public/anon table access via Row Level Security
--    (All portal & admin requests go through verified Next.js server API routes)
alter table public.portal_clients enable row level security;
alter table public.client_documents enable row level security;

-- Grant access to server-side service_role only (and refresh API schema cache)
grant usage on schema public to service_role;
grant all on table public.portal_clients to service_role;
grant all on table public.client_documents to service_role;
notify pgrst, 'reload schema';

-- 4. Create Private Storage Bucket for client Manuals & SOPs
insert into storage.buckets (id, name, public, file_size_limit)
values ('client-documents', 'client-documents', false, 26214400)
on conflict (id) do update
set public = false, file_size_limit = 26214400;
