insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values (
  'mtd-support-attachments',
  'mtd-support-attachments',
  false,
  10000000,
  array['application/pdf','image/jpeg','image/png','image/webp']
)
on conflict (id) do update set
  public=false,
  file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

create table if not exists public.support_ticket_attachments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  firm_id uuid not null references public.accounting_firms(id) on delete cascade,
  object_path text not null unique,
  file_name text not null,
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
  file_size bigint not null check (file_size between 1 and 10000000),
  created_at timestamptz not null default now()
);

create index if not exists idx_support_ticket_attachments_ticket
  on public.support_ticket_attachments (ticket_id, created_at);

alter table public.support_ticket_attachments enable row level security;

drop policy if exists server_managed_no_browser_select on public.support_ticket_attachments;
drop policy if exists server_managed_no_browser_insert on public.support_ticket_attachments;
drop policy if exists server_managed_no_browser_update on public.support_ticket_attachments;
drop policy if exists server_managed_no_browser_delete on public.support_ticket_attachments;

create policy server_managed_no_browser_select on public.support_ticket_attachments
  for select to anon, authenticated using (false);
create policy server_managed_no_browser_insert on public.support_ticket_attachments
  for insert to anon, authenticated with check (false);
create policy server_managed_no_browser_update on public.support_ticket_attachments
  for update to anon, authenticated using (false) with check (false);
create policy server_managed_no_browser_delete on public.support_ticket_attachments
  for delete to anon, authenticated using (false);

revoke all on public.support_ticket_attachments from anon, authenticated;
