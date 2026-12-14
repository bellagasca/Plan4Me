-- Signed-in users may use these tables; row level security limits them to their own rows.
-- Anonymous visitors get no access.
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;
revoke all on table public.profiles from anon;
revoke all on table public.tasks from anon;
