-- Stage 4: times the user approved for a task (one or more sessions).

create table public.scheduled_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint scheduled_blocks_valid_range check (ends_at > starts_at and ends_at - starts_at <= interval '16 hours')
);
comment on table public.scheduled_blocks is 'Approved time blocks for a task. Shown on the calendar and treated as busy by the scheduler.';
create index scheduled_blocks_user_start_idx on public.scheduled_blocks (user_id, starts_at);
create index scheduled_blocks_task_idx on public.scheduled_blocks (task_id);

alter table public.scheduled_blocks enable row level security;

create policy "Blocks: owner can read" on public.scheduled_blocks
  for select to authenticated using ((select auth.uid()) = user_id);
-- Insert only for your own tasks.
create policy "Blocks: owner can insert" on public.scheduled_blocks
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
  );
create policy "Blocks: owner can delete" on public.scheduled_blocks
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, delete on table public.scheduled_blocks to authenticated;
revoke all on table public.scheduled_blocks from anon;
