-- Shop data isolation across every table (PS-112, FR-73). A user signed in to one shop
-- can never read or change another shop's data, and the database enforces it.
--
-- The checks read the catalog, so a new table is covered as soon as its migration
-- lands: it must follow rules A1 to A7 (with their b, c and d sub-rules) and pass the
-- cross-shop checks in B. plan(n)
-- stays fixed as tables are added, because each rule is one check over all tables.
--
-- Inserting into another shop is tested per table (01, 03, 04 and later files): a
-- generic insert cannot fill each table's required columns.
begin;
select plan(19);

-- ---------------------------------------------------------------- definitions
-- Tables in public that are not shop data. Keep this list short and explain each entry.
--   shops     the shop itself; its shop key is id, so it is checked separately below
--   waitlist  landing page sign-ups, no shop (anon insert-only, see 02_waitlist)
-- risk_model_versions (F10) will join this list: model weights are shared by all shops.
create temporary table not_shop_tables (tbl name primary key) on commit drop;
insert into not_shop_tables values ('shops'), ('waitlist');

-- Every shop table, with the column that names its shop.
create temporary table key_tables (tbl name primary key, key name not null) on commit drop;
insert into key_tables
  select c.relname, 'shop_id'
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and c.relname not in (select tbl from not_shop_tables);
insert into key_tables values ('shops', 'id');

-- Findings from the plpgsql loops in part B, one row per offending table.
create temporary table findings (check_name text, tbl name, note text) on commit drop;
create temporary table fingerprints (tbl name primary key, before text, after text) on commit drop;
create temporary table ids (k text primary key, v uuid) on commit drop;
grant select on key_tables to authenticated;
grant select, insert on ids to authenticated;
grant select, insert on findings to authenticated;

-- ---------------------------------------------------------------- A. rules for every table

-- A1. Every shop table has shop_id uuid not null and its own foreign key on shop_id
-- alone to shops(id). Composite keys such as (shop_id, product_id) do not count, and
-- neither does a NOT VALID key, which existing rows were never checked against.
select is_empty($$
  select k.tbl::text
    from key_tables k
   where k.tbl <> 'shops'
     and (not exists (
            select 1 from pg_attribute a
             where a.attrelid = ('public.' || quote_ident(k.tbl))::regclass
               and a.attname = 'shop_id' and a.atttypid = 'uuid'::regtype
               and a.attnotnull and not a.attisdropped)
          or not exists (
            select 1 from pg_constraint f
             where f.contype = 'f' and f.convalidated
               and f.conrelid = ('public.' || quote_ident(k.tbl))::regclass
               and f.confrelid = 'public.shops'::regclass
               and f.conkey = array[(select a.attnum from pg_attribute a
                                      where a.attrelid = f.conrelid and a.attname = 'shop_id')]
               and f.confkey = array[(select a.attnum from pg_attribute a
                                       where a.attrelid = 'public.shops'::regclass and a.attname = 'id')]))
$$, 'A1: every shop table has shop_id uuid not null with a foreign key to shops(id)');

-- A1b. Every shop table has a full (not partial) index that starts with shop_id, so
-- every policy check and shop filter can use it. Unique constraints count.
select is_empty($$
  select k.tbl::text
    from key_tables k
   where k.tbl <> 'shops'
     and not exists (
       select 1 from pg_index i
        where i.indrelid = ('public.' || quote_ident(k.tbl))::regclass
          and i.indpred is null and i.indisvalid
          and i.indkey[0] = (select a.attnum from pg_attribute a
                              where a.attrelid = i.indrelid and a.attname = 'shop_id'))
$$, 'A1b: every shop table has an index starting with shop_id');

-- A2. Every policy is exactly app.is_member(<key>) or app.is_owner(<key>). Anchored,
-- so "app.is_member(shop_id) or true" fails. This is the text Postgres stores.
-- Compound rules (for example FR-70, an Assistant sees only today's sales) belong in
-- an app.* helper function called as app.helper(shop_id): add the helper's name to
-- this regex. Do not loosen the anchors.
select is_empty($$
  select p.tablename || '.' || p.policyname
    from pg_policies p join key_tables k on k.tbl = p.tablename
   where p.schemaname = 'public'
     and (   p.qual       !~ ('^app\.is_(member|owner)\(' || k.key || '\)$')
          or p.with_check !~ ('^app\.is_(member|owner)\(' || k.key || '\)$'))
$$, 'A2: every policy on a shop table checks app.is_member or app.is_owner on its shop key');

-- A3. No policy on a shop table applies to anon. A policy written without "to ..."
-- gets {public}, which includes anon.
select is_empty($$
  select p.tablename || '.' || p.policyname
    from pg_policies p join key_tables k on k.tbl = p.tablename
   where p.schemaname = 'public' and p.roles && array['anon', 'public']::name[]
$$, 'A3: no policy on a shop table is open to anon or public');

-- A4. Privileges of anon and authenticated on every table in public.
-- has_table_privilege also counts grants made to PUBLIC.
select is_empty($$
  select c.relname || ' ' || r.role || ' ' || pr.priv
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
         cross join (values ('anon'), ('authenticated')) r (role)
         cross join (values ('TRUNCATE'), ('REFERENCES'), ('TRIGGER'), ('MAINTAIN')) pr (priv)
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and has_table_privilege(r.role, c.oid, pr.priv)
$$, 'A4: anon and authenticated have no TRUNCATE, REFERENCES, TRIGGER or MAINTAIN on any table');

-- has_table_privilege checks the table-level grant only, so column-level grants (the
-- editable columns of shops, products, stock_levels, categories and product_costs, and
-- anon's column-level INSERT on waitlist) correctly do not count as table-level writes.
select is_empty($$
  select c.relname || ' ' || r.role || ' ' || pr.priv
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
         cross join (values ('anon'), ('authenticated')) r (role)
         cross join (values ('INSERT'), ('UPDATE'), ('DELETE')) pr (priv)
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and has_table_privilege(r.role, c.oid, pr.priv)
     and (c.relname, r.role, pr.priv) not in (
       -- Allowed table-level writes. Each one needs a policy that limits it.
       values ('product_costs'::name, 'authenticated', 'DELETE'))
$$, 'A4: no table-level INSERT, UPDATE or DELETE for anon or authenticated outside the allowlist');

select ok(not has_table_privilege('authenticated', 'public.products', 'UPDATE')
          and has_any_column_privilege('authenticated', 'public.products', 'UPDATE'),
  'A4: column-level grants are not counted as table-level grants');

-- A4b. anon reads no table in public. (waitlist is insert-only for anon.) And no app
-- user reads a table outside the shop data (not_shop_tables except shops, so today
-- waitlist), at table or column level: waitlist holds sign-up names, phones and emails.
select is_empty($$
  select c.relname || ' anon'
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and has_table_privilege('anon', c.oid, 'SELECT')
  union all
  select t.tbl || ' authenticated'
    from not_shop_tables t
   where t.tbl <> 'shops'
     and (has_table_privilege('authenticated', ('public.' || quote_ident(t.tbl))::regclass, 'SELECT')
          or has_any_column_privilege('authenticated', ('public.' || quote_ident(t.tbl))::regclass, 'SELECT'))
$$, 'A4b: anon has no SELECT on any table, and authenticated cannot read waitlist');

-- A4d. Column-level grants, which has_table_privilege (A4, A4b) does not see. Lists
-- every (table, role, privilege) granted on some columns but not on the table, and
-- compares it with the reviewed list below. shop_members must stay with no write
-- grant at all (members are written only by functions), and anon must never get a
-- column-level SELECT.
select is_empty($$
  select c.relname || ' ' || r.role || ' ' || pr.priv
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
         cross join (values ('anon'), ('authenticated')) r (role)
         cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('REFERENCES')) pr (priv)
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and has_any_column_privilege(r.role, c.oid, pr.priv)
     and not has_table_privilege(r.role, c.oid, pr.priv)
     and (c.relname, r.role, pr.priv) not in (values
       ('shops'::name,    'authenticated', 'UPDATE'),
       ('products',       'authenticated', 'INSERT'),
       ('products',       'authenticated', 'UPDATE'),
       ('stock_levels',   'authenticated', 'UPDATE'),
       ('product_costs',  'authenticated', 'INSERT'),
       ('product_costs',  'authenticated', 'UPDATE'),
       ('categories',     'authenticated', 'INSERT'),
       ('categories',     'authenticated', 'UPDATE'),
       ('waitlist',       'anon',          'INSERT'))
$$, 'A4d: column-level grants match the reviewed list');

-- A4c. A row's shop can never be changed from the app: no UPDATE on shop_id (or on id
-- for shops), at table or column level.
select is_empty($$
  select k.tbl || ' ' || r.role
    from key_tables k cross join (values ('anon'), ('authenticated')) r (role)
   where has_column_privilege(r.role, ('public.' || quote_ident(k.tbl))::regclass, k.key::text, 'UPDATE')
$$, 'A4c: anon and authenticated cannot update shop_id (id on shops)');

-- A5. A security definer function bypasses RLS, so each one must be listed here, by
-- full signature so a new overload is caught too, and needs its own cross-shop test
-- (register_shop in 01; complete_sale in PS-46 ...).
select is_empty($$
  select n.nspname || '.' || p.proname || '(' || oidvectortypes(p.proargtypes) || ')'
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where p.prosecdef and n.nspname in ('public', 'app', 'graphql_public')
     and n.nspname || '.' || p.proname || '(' || oidvectortypes(p.proargtypes) || ')' not in (
       'public.register_shop(text, text)',
       'app.is_member(uuid)',
       'app.is_owner(uuid)',
       'app.create_stock_level()')
$$, 'A5: every security definer function is in the reviewed allowlist');

-- A5b. Every security definer function pins search_path to '' (so a caller cannot
-- swap in their own objects) and is not executable by anon.
select is_empty($$
  select n.nspname || '.' || p.proname || '(' || oidvectortypes(p.proargtypes) || ')'
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where p.prosecdef and n.nspname in ('public', 'app', 'graphql_public')
     and (not coalesce(p.proconfig, '{}') @> array['search_path=""']
          or has_function_privilege('anon', p.oid, 'EXECUTE'))
$$, 'A5b: every security definer function sets search_path and is closed to anon');

-- A6. A foreign key from one shop table to another includes shop_id on both sides, in
-- the same position, as (shop_id, product_id) references products (shop_id, id) does.
-- This stops a row in shop B pointing at shop A's product, for future tables such as
-- sale_lines or credit_entries. Keys to shops itself are covered by A1.
-- A NOT VALID key counts as a violation: existing rows were never checked against it.
select is_empty($$
  select f.conrelid::regclass || '.' || f.conname
    from pg_constraint f
    join key_tables src on ('public.' || quote_ident(src.tbl))::regclass = f.conrelid
    join key_tables dst on ('public.' || quote_ident(dst.tbl))::regclass = f.confrelid
   where f.contype = 'f' and src.tbl <> 'shops' and dst.tbl <> 'shops'
     and (not f.convalidated or not exists (
       select 1 from generate_subscripts(f.conkey, 1) i
        where f.conkey[i] = (select a.attnum from pg_attribute a
                              where a.attrelid = f.conrelid and a.attname = 'shop_id')
          and f.confkey[i] = (select a.attnum from pg_attribute a
                               where a.attrelid = f.confrelid and a.attname = 'shop_id')))
$$, 'A6: foreign keys between shop tables carry shop_id and are validated');

-- A7. Views run with their owner's rights unless security_invoker is set, which would
-- skip RLS. Materialized views and foreign tables have no RLS at all, so the app roles
-- must not read them. Postgres keeps the option as written, so every spelling of true
-- is accepted.
select is_empty($$
  select n.nspname || '.' || c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'app', 'graphql_public')
     and (   (c.relkind = 'v'
              and not exists (
                select 1 from unnest(coalesce(c.reloptions, '{}')) opt
                 where lower(opt) ~ '^security_invoker=(t|tr|tru|true|y|ye|yes|on|1)$'))
          or (c.relkind in ('m', 'f')
              and (has_table_privilege('anon', c.oid, 'SELECT')
                   or has_table_privilege('authenticated', c.oid, 'SELECT'))))
$$, 'A7: views use security_invoker; materialized views and foreign tables are not readable');

-- ---------------------------------------------------------------- B. seed two shops
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner.a@pocketshop.test'),
  ('22222222-2222-2222-2222-222222222222', 'assistant.a@pocketshop.test'),
  ('33333333-3333-3333-3333-333333333333', 'owner.b@pocketshop.test');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into ids values ('shop_a', public.register_shop('Kelum Stores', 'Kelum'));
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
insert into ids values ('shop_b', public.register_shop('Nimal Grocery', 'Nimal'));

-- Shop A gets a row in every shop table. The product trigger creates its stock row.
-- Owner A's claims, so created_by on the seeded rows is Owner A.
reset role;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into public.shop_members (shop_id, user_id, role, display_name)
  select v, '22222222-2222-2222-2222-222222222222', 'assistant', 'Saman' from ids where k = 'shop_a';
insert into public.categories (id, shop_id, name)
  select 'cccccccc-0000-0000-0000-00000000000a', v, 'Dairy' from ids where k = 'shop_a';
insert into public.products (id, shop_id, name, selling_price, unit, category_id)
  select 'aaaaaaaa-0000-0000-0000-000000000001', v, 'Anchor 400g', 1150, 'pack',
         'cccccccc-0000-0000-0000-00000000000a' from ids where k = 'shop_a';
insert into public.product_costs (shop_id, product_id, cost_price)
  select v, 'aaaaaaaa-0000-0000-0000-000000000001', 980 from ids where k = 'shop_a';

-- B2. Every table holds shop A data, so B cannot pass on an empty table. A new table
-- fails here until it gets a row in the seed above.
do $$
declare
  r record;
  n bigint;
  shop_a uuid := (select v from ids where k = 'shop_a');
begin
  for r in select tbl, key from key_tables loop
    execute format('select count(*) from public.%I where %I = $1', r.tbl, r.key) into n using shop_a;
    if n = 0 then insert into findings values ('seed', r.tbl); end if;
  end loop;
end $$;
select is_empty($$ select tbl::text from findings where check_name = 'seed' $$,
  'B2: the test seeds shop A data in every shop table');

-- B3. Fingerprint shop A's rows in every table, as the database owner.
do $$
declare
  r record;
  h text;
  shop_a uuid := (select v from ids where k = 'shop_a');
begin
  for r in select tbl, key from key_tables loop
    execute format('select md5(string_agg(row(t.*)::text, '','' order by row(t.*)::text)) '
                   'from public.%I t where %I = $1', r.tbl, r.key) into h using shop_a;
    insert into fingerprints (tbl, before) values (r.tbl, h);
  end loop;
end $$;

-- ---------------------------------------------------------------- Owner A
-- B3b. Positive control: Owner A can read their own rows in every table, including the
-- owner-only ones. It proves reads only, so it guards B4: Owner B sees nothing because
-- of isolation, not because the helpers or grants are broken for everyone. B5's
-- blocked writes are backed by the per-table write tests in 01, 03 and 04, and by A4
-- and A4d for grants.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
do $$
declare
  r record;
  n bigint;
  shop_a uuid := (select v from ids where k = 'shop_a');
begin
  for r in select tbl, key from key_tables loop
    begin
      execute format('select count(*) from public.%I where %I = $1', r.tbl, r.key) into n using shop_a;
      if n = 0 then insert into findings values ('own_read', r.tbl); end if;
    exception when insufficient_privilege then
      insert into findings values ('own_read', r.tbl, sqlerrm);
    end;
  end loop;
end $$;
select is_empty($$ select tbl::text from findings where check_name = 'own_read' $$,
  'B3b: Owner A can read their own rows in every shop table');

-- ---------------------------------------------------------------- Owner B
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

-- B4. Owner B reads no shop A row in any table.
do $$
declare
  r record;
  n bigint;
  shop_a uuid := (select v from ids where k = 'shop_a');
begin
  for r in select tbl, key from key_tables loop
    begin
      execute format('select count(*) from public.%I where %I = $1', r.tbl, r.key) into n using shop_a;
      if n > 0 then insert into findings values ('read', r.tbl); end if;
    exception when insufficient_privilege then
      -- Safe to skip: A4d limits column-level SELECT to the reviewed list, and B3b
      -- proves Owner A can read every table, so a 42501 here is not a broken check.
      null;
    end;
  end loop;
end $$;
select is_empty($$ select tbl::text from findings where check_name = 'read' $$,
  'B4: Owner B cannot read shop A rows in any table');

-- B5. Owner B cannot update or delete shop A rows in any table. A write is blocked
-- when it raises 42501 or touches no row. The update sets a column to itself, using a
-- column authenticated may update where there is one, so RLS is what gets tested.
-- (Not the updated_at trigger: now() is fixed for the whole transaction.)
-- Each 42501 message is kept as a 'b5_note' finding, which no check reads, so a missing
-- grant and a failed policy can be told apart when debugging.
do $$
declare
  r record;
  col name;
  n bigint;
  shop_a uuid := (select v from ids where k = 'shop_a');
begin
  for r in select tbl, key from key_tables loop
    select a.attname into col
      from pg_attribute a
     where a.attrelid = ('public.' || quote_ident(r.tbl))::regclass
       and a.attnum > 0 and not a.attisdropped
       and has_column_privilege(a.attrelid, a.attnum, 'UPDATE')
     order by a.attnum limit 1;
    col := coalesce(col, r.key);

    begin
      execute format('update public.%I set %I = %I where %I = $1', r.tbl, col, col, r.key) using shop_a;
      get diagnostics n = row_count;
      if n > 0 then insert into findings values ('write', r.tbl || ' update'); end if;
    exception when insufficient_privilege then
      insert into findings values ('b5_note', r.tbl || ' update', sqlerrm);
    end;

    begin
      execute format('delete from public.%I where %I = $1', r.tbl, r.key) using shop_a;
      get diagnostics n = row_count;
      if n > 0 then insert into findings values ('write', r.tbl || ' delete'); end if;
    exception when insufficient_privilege then
      insert into findings values ('b5_note', r.tbl || ' delete', sqlerrm);
    end;
  end loop;
end $$;
select is_empty($$ select tbl::text from findings where check_name = 'write' $$,
  'B5: Owner B cannot update or delete shop A rows in any table');

-- B6. Back as the database owner (bypasses RLS): shop A's data is unchanged.
reset role;
do $$
declare
  r record;
  h text;
  shop_a uuid := (select v from ids where k = 'shop_a');
begin
  for r in select tbl, key from key_tables loop
    execute format('select md5(string_agg(row(t.*)::text, '','' order by row(t.*)::text)) '
                   'from public.%I t where %I = $1', r.tbl, r.key) into h using shop_a;
    update fingerprints set after = h where tbl = r.tbl;
  end loop;
end $$;
select is_empty($$ select tbl::text from fingerprints where after is distinct from before $$,
  'B6: shop A''s rows are unchanged in every table');

select * from finish();
rollback;
