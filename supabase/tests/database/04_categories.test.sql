-- Shop isolation, roles and naming rules for categories and products.category_id
-- (PS-123, FR-12, FR-14, FR-70, FR-73).
begin;
select plan(27);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner.a@pocketshop.test'),
  ('22222222-2222-2222-2222-222222222222', 'assistant.a@pocketshop.test'),
  ('33333333-3333-3333-3333-333333333333', 'owner.b@pocketshop.test');

create temporary table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated, anon;
insert into ids values
  ('dairy_a', 'cccccccc-0000-0000-0000-00000000000a'),
  ('dairy_b', 'cccccccc-0000-0000-0000-00000000000b'),
  ('anchor',  'aaaaaaaa-0000-0000-0000-000000000001');

select ok((select relrowsecurity from pg_class where oid = 'public.categories'::regclass),
  'RLS is enabled on categories');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into ids values ('shop_a', public.register_shop('Kelum Stores', 'Kelum'));

set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
insert into ids values ('shop_b', public.register_shop('Nimal Grocery', 'Nimal'));
select lives_ok($$ insert into public.categories (id, shop_id, name)
  values ((select v from ids where k = 'dairy_b'), (select v from ids where k = 'shop_b'), 'Dairy') $$,
  'Owner B can create a category in shop B');

reset role;
insert into public.shop_members (shop_id, user_id, role, display_name)
  select v, '22222222-2222-2222-2222-222222222222', 'assistant', 'Saman' from ids where k = 'shop_a';

-- ---------------------------------------------------------------- Owner A
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok($$ insert into public.categories (id, shop_id, name)
  values ((select v from ids where k = 'dairy_a'), (select v from ids where k = 'shop_a'), 'Dairy') $$,
  'Owner A can create a category with the same name as one in shop B');
select lives_ok($$ insert into public.products (id, shop_id, name, selling_price, category_id)
  values ((select v from ids where k = 'anchor'), (select v from ids where k = 'shop_a'), 'Anchor 400g', 1150,
          (select v from ids where k = 'dairy_a')) $$,
  'Owner A can create a product in a category');
select results_eq($$ select name from public.categories $$, array['Dairy'],
  'a member of shop A sees shop A''s categories only');
select is_empty($$ select 1 from public.categories where shop_id = (select v from ids where k = 'shop_b') $$,
  'shop A cannot see shop B''s categories');

select throws_ok($$ insert into public.categories (shop_id, name)
  values ((select v from ids where k = 'shop_a'), 'dairy') $$,
  '23505', null, 'two live categories differing only by case are rejected');
select throws_ok($$ insert into public.categories (shop_id, name)
  values ((select v from ids where k = 'shop_a'), '') $$,
  '23514', null, 'a blank category name is rejected');
select throws_ok($$ insert into public.categories (shop_id, name)
  values ((select v from ids where k = 'shop_a'), ' Grocery') $$,
  '23514', null, 'a space-padded category name is rejected');
select throws_ok($$ update public.products set category_id = (select v from ids where k = 'dairy_b')
  where id = (select v from ids where k = 'anchor') $$,
  '23503', null, 'a product cannot use another shop''s category');

update public.products set category_id = null where id = (select v from ids where k = 'anchor');
select is((select category_id from public.products where id = (select v from ids where k = 'anchor')),
  null::uuid, 'Owner A can clear a product''s category');
update public.products set category_id = (select v from ids where k = 'dairy_a')
  where id = (select v from ids where k = 'anchor');
select is((select category_id from public.products where id = (select v from ids where k = 'anchor')),
  (select v from ids where k = 'dairy_a'), 'Owner A can set a product''s category');

select throws_ok($$ truncate public.categories $$, '42501', null, 'authenticated cannot truncate categories');
select throws_ok($$ delete from public.categories $$, '42501', null, 'categories are archived, never deleted');

-- ---------------------------------------------------------------- Assistant A
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*)::int from public.categories), 1, 'Assistant A sees shop A''s categories');
select throws_ok($$ insert into public.categories (shop_id, name)
  values ((select v from ids where k = 'shop_a'), 'Grocery') $$,
  '42501', null, 'Assistant cannot create a category');
update public.categories set name = 'Renamed';
select is((select name from public.categories), 'Dairy', 'Assistant cannot rename a category');
update public.categories set archived_at = now();
select is((select archived_at from public.categories), null::timestamptz, 'Assistant cannot archive a category');
update public.products set category_id = null;
select is((select category_id from public.products where id = (select v from ids where k = 'anchor')),
  (select v from ids where k = 'dairy_a'), 'Assistant cannot change a product''s category');

-- ---------------------------------------------------------------- Owner B
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select results_eq($$ select name from public.categories $$, array['Dairy'], 'Owner B sees only shop B''s category');
select throws_ok($$ insert into public.categories (shop_id, name)
  values ((select v from ids where k = 'shop_a'), 'Planted') $$,
  '42501', null, 'Owner B cannot create a category in shop A');
update public.categories set name = 'Hijacked', archived_at = now()
  where id = (select v from ids where k = 'dairy_a');
update public.products set category_id = null;

-- ---------------------------------------------------------------- anon
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$ select 1 from public.categories $$, '42501', null, 'anon has no access to categories');

-- Read back as the database owner, which bypasses RLS.
reset role;
select results_eq($$ select name, archived_at is null from public.categories
    where id = (select v from ids where k = 'dairy_a') $$,
  $$ values ('Dairy', true) $$, 'Owner B could not rename or archive shop A''s category');
select is((select category_id from public.products where id = (select v from ids where k = 'anchor')),
  (select v from ids where k = 'dairy_a'), 'Owner B could not change shop A''s product category');

-- ---------------------------------------------------------------- archived names
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ update public.categories set archived_at = now()
  where id = (select v from ids where k = 'dairy_a') $$, 'Owner A can archive a category');
select is((select archived_at is not null from public.categories where id = (select v from ids where k = 'dairy_a')),
  true, 'the archive was applied');
select lives_ok($$ insert into public.categories (shop_id, name)
  values ((select v from ids where k = 'shop_a'), 'dairy') $$,
  'an archived category''s name can be reused');

select * from finish();
rollback;
