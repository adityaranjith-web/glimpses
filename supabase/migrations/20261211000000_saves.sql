-- GLIMpses: one save slot per player.
-- Players sign in anonymously (Supabase Auth > Sign In / Providers > "Allow anonymous sign-ins" must be ON).
create table if not exists public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,                    -- the SaveData object from src/systems/SaveSystem.ts
  day int generated always as ((data ->> 'day')::int) stored,
  updated_at timestamptz not null default now()
);

alter table public.saves enable row level security;

-- Each player can only see and change their own save.
create policy "read own save" on public.saves
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own save" on public.saves
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own save" on public.saves
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
