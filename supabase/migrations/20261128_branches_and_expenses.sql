-- ============================================================
-- Migration: branch on deliveries + expense tracking
-- Date: 2026-11-28
--
-- Purely ADDITIVE — no existing column, row or policy is changed or
-- dropped. Safe to run more than once (IF NOT EXISTS everywhere).
--
-- How to apply: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run.
-- ============================================================

-- 1) Deliveries (Receiving) now record which branch logged them, so
--    History and Revenue can filter by branch. Older rows stay NULL and
--    appear under "All Branches".
alter table public.deliveries
  add column if not exists branch_id text;

create index if not exists deliveries_branch_id_idx on public.deliveries (branch_id);
create index if not exists bills_branch_id_idx on public.bills (branch_id);

-- 2) One-off expenses: labour, toll, kharcha (daily spending), advance.
create table if not exists public.expenses (
  id          uuid primary key default gen_random_uuid(),
  category    text not null check (category in ('labour', 'toll', 'kharcha', 'advance')),
  amount      numeric not null check (amount > 0),
  date        date not null default current_date,
  note        text,
  branch_id   text not null,
  created_at  timestamptz not null default now()
);

create index if not exists expenses_date_idx on public.expenses (date);
create index if not exists expenses_branch_id_idx on public.expenses (branch_id);

-- 3) Default recurring expenses: rent, bills, WiFi... Each one repeats
--    from start_date at its frequency; the app turns them into dated
--    expense entries when it calculates totals (nothing is generated
--    in the database, so editing the amount or deleting it is instant).
create table if not exists public.recurring_expenses (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  amount      numeric not null check (amount > 0),
  frequency   text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  start_date  date not null default current_date,
  note        text,
  branch_id   text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create index if not exists recurring_expenses_branch_id_idx on public.recurring_expenses (branch_id);

-- 4) Row Level Security — same rule as every other table in this app:
--    only the signed-in admin can read or write.
alter table public.expenses enable row level security;
alter table public.recurring_expenses enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'expenses'
      and policyname = 'Authenticated admin full access - expenses'
  ) then
    create policy "Authenticated admin full access - expenses"
      on public.expenses for all
      using (auth.role() = 'authenticated')
      with check (auth.role() = 'authenticated');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'recurring_expenses'
      and policyname = 'Authenticated admin full access - recurring_expenses'
  ) then
    create policy "Authenticated admin full access - recurring_expenses"
      on public.recurring_expenses for all
      using (auth.role() = 'authenticated')
      with check (auth.role() = 'authenticated');
  end if;
end $$;
