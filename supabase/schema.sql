-- Phase Zero shared ledger schema. Apply in Supabase SQL Editor.
create extension if not exists "uuid-ossp";
create table public.ledgers (id uuid primary key default uuid_generate_v4(), name text not null, created_at timestamptz default now());
create table public.ledger_members (id uuid primary key default uuid_generate_v4(), ledger_id uuid references public.ledgers(id) on delete cascade, user_id uuid references auth.users(id) on delete cascade, role text not null default 'member' check (role in ('owner','member')), created_at timestamptz default now(), unique(ledger_id,user_id));
create table public.expenses (id uuid primary key default uuid_generate_v4(), client_id uuid not null unique, ledger_id uuid references public.ledgers(id) on delete cascade, amount_rials bigint not null check (amount_rials > 0), description text not null default '', payer_name text not null default '', financial_date date not null default current_date, recorded_by uuid references auth.users(id), created_at timestamptz default now());
alter table public.ledgers enable row level security;
alter table public.ledger_members enable row level security;
alter table public.expenses enable row level security;
create policy "members can view their ledgers" on public.ledgers for select using (id in (select ledger_id from public.ledger_members where user_id=auth.uid()));
create policy "members can view membership of their ledgers" on public.ledger_members for select using (ledger_id in (select ledger_id from public.ledger_members where user_id=auth.uid()));
create policy "members can view expenses of their ledgers" on public.expenses for select using (ledger_id in (select ledger_id from public.ledger_members where user_id=auth.uid()));
create policy "members can insert expenses into their ledgers" on public.expenses for insert with check (ledger_id in (select ledger_id from public.ledger_members where user_id=auth.uid()) and recorded_by=auth.uid());
create policy "recorder can update their own expenses" on public.expenses for update using (recorded_by=auth.uid()) with check (recorded_by=auth.uid());
-- Explicit grants for Supabase API roles; RLS remains the authorization boundary.
grant select on public.ledgers, public.ledger_members, public.expenses to authenticated;
grant insert, update on public.expenses to authenticated;
