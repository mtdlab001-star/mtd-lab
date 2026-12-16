create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique,
  firm_id uuid not null references public.accounting_firms(id) on delete cascade,
  submitted_by text not null,
  contact_name text not null,
  contact_email text not null,
  category text not null check (category in (
    'access',
    'hmrc-connection',
    'digital-records',
    'quarterly-update',
    'year-end',
    'billing',
    'other'
  )),
  subject text not null,
  description text not null,
  taxpayer_id text references public.taxpayers(id) on delete set null,
  tax_year text,
  page_url text,
  status text not null default 'received' check (status in ('received','in-progress','resolved','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_firm_created
  on public.support_tickets (firm_id, created_at desc);

alter table public.support_tickets enable row level security;

drop policy if exists server_managed_no_browser_select on public.support_tickets;
drop policy if exists server_managed_no_browser_insert on public.support_tickets;
drop policy if exists server_managed_no_browser_update on public.support_tickets;
drop policy if exists server_managed_no_browser_delete on public.support_tickets;

create policy server_managed_no_browser_select on public.support_tickets
  for select to anon, authenticated using (false);
create policy server_managed_no_browser_insert on public.support_tickets
  for insert to anon, authenticated with check (false);
create policy server_managed_no_browser_update on public.support_tickets
  for update to anon, authenticated using (false) with check (false);
create policy server_managed_no_browser_delete on public.support_tickets
  for delete to anon, authenticated using (false);

revoke all on public.support_tickets from anon, authenticated;
