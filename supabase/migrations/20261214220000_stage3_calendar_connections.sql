-- Stage 3: one connected calendar feed per user.
-- The private calendar link is stored ENCRYPTED by the server (AES-256-GCM, key
-- held only in Vercel). The database never sees the link in plain text, and the
-- browser never receives it.

create table public.calendar_connections (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  source text not null check (source in ('google', 'apple', 'outlook')),
  encrypted_url text not null check (char_length(encrypted_url) between 20 and 8000),
  calendar_name text check (char_length(calendar_name) <= 200),
  calendar_time_zone text check (char_length(calendar_time_zone) <= 64),
  last_synced_at timestamptz,
  last_error text check (char_length(last_error) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.calendar_connections is 'A user''s connected calendar feed. encrypted_url is ciphertext; only the server can decrypt it.';

alter table public.calendar_connections enable row level security;

create policy "Calendar: owner can read" on public.calendar_connections
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Calendar: owner can insert" on public.calendar_connections
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Calendar: owner can update" on public.calendar_connections
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Calendar: owner can delete" on public.calendar_connections
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.calendar_connections to authenticated;
revoke all on table public.calendar_connections from anon;

create trigger calendar_connections_set_updated_at before update on public.calendar_connections
  for each row execute function public.set_updated_at();
