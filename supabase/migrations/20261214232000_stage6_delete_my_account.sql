-- Stage 6: let a signed-in user permanently delete their own account.
-- Removing the auth user cascades to profiles, tasks, scheduled_blocks and
-- calendar_connections (all reference auth.users with ON DELETE CASCADE).
-- Supabase's linter flags signed-in access to this SECURITY DEFINER function;
-- that's intended: it only ever deletes the caller (auth.uid()).

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end;
$$;

comment on function public.delete_my_account() is 'Deletes the calling user and, by cascade, all of their data. Only ever affects the caller.';

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
