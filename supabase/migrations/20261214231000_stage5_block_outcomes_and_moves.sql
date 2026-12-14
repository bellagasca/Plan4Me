-- Stage 5: record what happened to each planned session, remember when it was
-- added to the user's own calendar, and allow approved moves.

alter table public.scheduled_blocks
  add column outcome text check (outcome in ('done', 'missed')),
  add column added_to_calendar_at timestamptz,
  add column updated_at timestamptz not null default now();

comment on column public.scheduled_blocks.outcome is 'Set by the user after the session: done or missed. Null = not reviewed yet.';
comment on column public.scheduled_blocks.added_to_calendar_at is 'When the user opened the one-click add for their own calendar (at the current time).';

create policy "Blocks: owner can update" on public.scheduled_blocks
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Only these columns can change; a block can't be moved to another user or task.
grant update (starts_at, ends_at, outcome, added_to_calendar_at) on table public.scheduled_blocks to authenticated;

create trigger scheduled_blocks_set_updated_at before update on public.scheduled_blocks
  for each row execute function public.set_updated_at();
