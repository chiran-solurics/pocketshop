-- create_product saves a product, its cost and its reorder level in one transaction,
-- for the shop's Owner only (PS-51, FR-12, FR-70, FR-73).
begin;
select plan(18);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner.a@pocketshop.test'),
  ('22222222-2222-2222-2222-222222222222', 'assistant.a@pocketshop.test'),
  ('33333333-3333-3333-3333-333333333333', 'owner.b@pocketshop.test');

create temporary table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated, anon;
insert into ids values
  ('soap', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('dhal', 'aaaaaaaa-0000-0000-0000-000000000002'),
  ('bad',  'aaaaaaaa-0000-0000-0000-000000000003');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into ids values ('shop_a', public.register_shop('Kelum Stores', 'Kelum'));
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
insert into ids values ('shop_b', public.register_shop('Nimal Grocery', 'Nimal'));

reset role;
insert into public.shop_members (shop_id, user_id, role, display_name)
  select v, '22222222-2222-2222-2222-222222222222', 'assistant', 'Saman' from ids where k = 'shop_a';

-- ---------------------------------------------------------------- Owner A
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(
  public.create_product((select v from ids where k = 'shop_a'), (select v from ids where k = 'soap'),
    'Sunlight soap', 150, 'piece', '4790000000011', null, 120, 5),
  (select v from ids where k = 'soap'),
  'the Owner can create a product and gets its id back');
select results_eq($$ select name, selling_price, unit, barcode from public.products
  where id = (select v from ids where k = 'soap') $$,
  $$ values ('Sunlight soap'::text, 150.00::numeric, 'piece'::text, '4790000000011'::text) $$,
  'the product row is saved');
select results_eq($$ select cost_price from public.product_costs where product_id = (select v from ids where k = 'soap') $$,
  $$ values (120.00::numeric) $$, 'the cost price is saved in product_costs');
select results_eq($$ select qty, reorder_level from public.stock_levels where product_id = (select v from ids where k = 'soap') $$,
  $$ values (0::numeric, 5::numeric) $$, 'the stock row has the reorder level');

select lives_ok($$ select public.create_product((select v from ids where k = 'shop_a'), (select v from ids where k = 'dhal'),
  'Red dhal', 380, 'kg', null, null, null, null) $$,
  'the optional fields can be left out');
select is_empty($$ select 1 from public.product_costs where product_id = (select v from ids where k = 'dhal') $$,
  'no cost price means no product_costs row');
select results_eq($$ select reorder_level from public.stock_levels where product_id = (select v from ids where k = 'dhal') $$,
  $$ values (null::numeric) $$, 'no reorder level leaves it empty');

-- A retry after a lost reply sends the same id again.
select is(
  public.create_product((select v from ids where k = 'shop_a'), (select v from ids where k = 'soap'),
    'Sunlight soap', 150, 'piece', '4790000000011', null, 120, 5),
  (select v from ids where k = 'soap'),
  'calling it again with the same id (and barcode) returns that id');
select is(
  public.create_product((select v from ids where k = 'shop_a'), (select v from ids where k = 'dhal'),
    'Red dhal', 380, 'kg', null, null, null, null),
  (select v from ids where k = 'dhal'),
  'calling it again with the same id (no barcode) returns that id');
select results_eq($$ select count(*)::int from public.products where name in ('Sunlight soap', 'Red dhal') $$,
  $$ values (2) $$, 'the retries leave exactly one of each product');
select results_eq($$ select count(*)::int from public.product_costs where product_id = (select v from ids where k = 'soap') $$,
  $$ values (1) $$, 'the retry does not save a second cost price');

select throws_ok($$ select public.create_product((select v from ids where k = 'shop_a'), null,
  'Another soap', 99, 'piece', '4790000000011', null, null, null) $$,
  'PS409', null, 'a barcode used by another live product gives PS409');

select throws_ok($$ select public.create_product((select v from ids where k = 'shop_a'), (select v from ids where k = 'bad'),
  'Bad cost', 50, 'piece', null, null, -1, null) $$,
  '23514', null, 'a negative cost price is rejected');
select is_empty($$ select 1 from public.products where id = (select v from ids where k = 'bad') $$,
  'a failed create leaves no half-saved product');

-- ---------------------------------------------------------------- Assistant A
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select throws_ok($$ select public.create_product((select v from ids where k = 'shop_a'), null,
  'Assistant item', 10, 'piece', null, null, null, null) $$,
  'PS401', null, 'an Assistant cannot create a product');

-- ---------------------------------------------------------------- Owner B
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_ok($$ select public.create_product((select v from ids where k = 'shop_a'), null,
  'Other shop item', 10, 'piece', null, null, null, null) $$,
  'PS401', null, 'the Owner of another shop cannot create a product in shop A');
select lives_ok($$ select public.create_product((select v from ids where k = 'shop_b'), null,
  'Sunlight soap', 160, 'piece', '4790000000011', null, null, null) $$,
  'another shop can use the same barcode');

-- ---------------------------------------------------------------- anon
reset role;
select ok(not has_function_privilege('anon',
  'public.create_product(uuid, uuid, text, numeric, text, text, uuid, numeric, numeric)', 'execute'),
  'anon cannot call create_product');

select * from finish();
rollback;
