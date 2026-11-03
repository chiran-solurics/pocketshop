-- Fails if any table in public has row-level security switched off.
-- Every new table must enable RLS in the same migration that creates it.
begin;
select plan(1);

select is_empty(
  $$ select c.relname::text
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p')
        and not c.relrowsecurity $$,
  'every table in public has RLS enabled'
);

select * from finish();
rollback;
