begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

select is_empty(
  $$select p.proname from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef
      and (has_function_privilege('anon', p.oid, 'execute')
        or has_function_privilege('authenticated', p.oid, 'execute'))$$,
  'Data API roles cannot invoke public security definer functions'
);

select ok(not has_function_privilege('anon', 'public.handle_new_user()', 'execute'),
  'anonymous callers cannot execute the profile trigger');
select ok(not has_function_privilege('authenticated', 'public.handle_new_user()', 'execute'),
  'signed-in callers cannot execute the profile trigger');
select is(
  (select count(*) from pg_proc p
   where p.pronamespace = 'private'::regnamespace
     and p.proname in ('is_group_member','is_group_admin','can_see_profile')
     and p.prosecdef and has_function_privilege('authenticated',p.oid,'execute')
     and not has_function_privilege('anon',p.oid,'execute')),
  3::bigint, 'RLS retains all three helpers in the private schema'
);
select is_empty(
  $$select p.proname from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('is_group_member','is_group_admin','can_see_profile')$$,
  'membership helpers are not public RPCs'
);
select * from finish();
rollback;
