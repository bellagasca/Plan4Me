-- Stage 2: user profiles (with preferences) and tasks, owner-only access.
-- Already applied to the Supabase project; kept here for version control.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'One row per user: display name and scheduling preferences.';

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  duration_minutes integer not null check (duration_minutes between 5 and 1440),
  deadline date,
  preferred_days smallint[] not null default '{}'
    check (preferred_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  category text not null default 'study'
    check (category in ('class', 'work', 'study', 'fitness', 'personal')),
  notes text check (char_length(notes) <= 2000),
  status text not null default 'unscheduled' check (status in ('unscheduled', 'scheduled', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.tasks is 'Things a user needs to fit into their schedule.';
create index tasks_user_id_created_at_idx on public.tasks (user_id, created_at desc);

-- Row level security: every user sees and changes only their own rows.
alter table public.profiles enable row level security;
alter table public.tasks enable row level security;

create policy "Profiles: owner can read" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Profiles: owner can insert" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Profiles: owner can update" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Tasks: owner can read" on public.tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Tasks: owner can insert" on public.tasks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Tasks: owner can update" on public.tasks
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Tasks: owner can delete" on public.tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Keep updated_at current.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

-- Create a profile automatically when someone signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''));
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
