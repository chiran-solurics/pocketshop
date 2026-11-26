-- Shop isolation and roles for products, stock_levels and product_costs (PS-123,
-- Architecture 5.6, FR-14, FR-18, FR-70, FR-73).
begin;
select plan(41);

-- Three users: Owner and Assistant of shop A, and the Owner of shop B.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner.a@pocketshop.test'),
  ('22222222-2222-2222-2222-222222222222', 'assistant.a@pocketshop.test'),
  ('33333333-3333-3333-3333-333333333333', 'owner.b@pocketshop.test');

create temporary table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated, anon;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into ids values ('shop_a', public.register_shop('Kelum Stores', 'Kelum'));

set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
insert into ids values ('shop_b', public.register_shop('Nimal Grocery', 'Nimal'));

reset role;
insert into public.shop_members (shop_id, user_id, role, display_name)
  select v, '22222222-2222-2222-2222-222222222222', 'assistant', 'Saman' from ids where k = 'shop_a';
insert into ids values
  ('anchor', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('dhal',   'aaaaaaaa-0000-0000-0000-000000000002');

-- ---------------------------------------------------------------- Owner A
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok($$
  insert into public.products (id, shop_id, name, selling_price, unit, barcode)
  values ((select v from ids where k = 'anchor'), (select v from ids where k = 'shop_a'), 'Anchor 400g', 1150, 'pack', '4792024010012'),
         ((select v from ids where k = 'dhal'),   (select v from ids where k = 'shop_a'), 'Red dhal (loose)', 380, 'kg', null) $$,
  'Owner A can create products');
select is((select unit from public.products where name = 'Red dhal (loose)'), 'kg', 'unit is stored');
select results_eq($$ select qty from public.stock_levels order by qty $$, $$ values (0::numeric), (0::numeric) $$,
  'each new product gets a stock row with qty 0');
select is((select created_by from public.stock_levels where product_id = (select v from ids where k = 'anchor')),
  '11111111-1111-1111-1111-111111111111'::uuid, 'the stock row records who created the product');

update public.stock_levels set reorder_level = 5 where product_id = (select v from ids where k = 'anchor');
select is((select reorder_level from public.stock_levels where product_id = (select v from ids where k = 'anchor')),
  5.000::numeric, 'Owner A can set the reorder level');
select throws_ok($$ update public.stock_levels set qty = 100 $$, '42501', null, 'Owner cannot change qty directly');
select throws_ok($$ insert into public.stock_levels (shop_id, product_id)
  values ((select v from ids where k = 'shop_a'), (select v from ids where k = 'anchor')) $$,
  '42501', null, 'Owner cannot insert stock rows directly');
select throws_ok($$ delete from public.products $$, '42501', null, 'products are archived, never deleted');

select lives_ok($$ insert into public.product_costs (shop_id, product_id, cost_price)
  values ((select v from ids where k = 'shop_a'), (select v from ids where k = 'anchor'), 980) $$,
  'Owner A can set a cost price');

select throws_ok($$ insert into public.products (shop_id, name, selling_price, barcode)
  values ((select v from ids where k = 'shop_a'), 'Another', 10, '4792024010012') $$,
  '23505', null, 'a barcode already used in the shop is rejected');
select throws_ok($$ insert into public.products (shop_id, name, selling_price, unit)
  values ((select v from ids where k = 'shop_a'), 'Bad unit', 10, 'dozen') $$,
  '23514', null, 'a unit outside the fixed list is rejected');
select throws_ok($$ insert into public.products (shop_id, name, selling_price)
  values ((select v from ids where k = 'shop_a'), 'Free', 0) $$,
  '23514', null, 'a selling price of zero is rejected');
select throws_ok($$ insert into public.products (shop_id, name, selling_price, barcode)
  values ((select v from ids where k = 'shop_a'), 'Spaced', 10, ' 4792024010099') $$,
  '23514', null, 'a barcode with a leading space is rejected');
select throws_ok($$ update public.products set shop_id = (select v from ids where k = 'shop_b')
  where id = (select v from ids where k = 'anchor') $$,
  '42501', null, 'Owner cannot move a product to another shop');

-- ---------------------------------------------------------------- Assistant A
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*)::int from public.products), 2, 'Assistant A sees the products of shop A');
select is((select count(*)::int from public.stock_levels), 2, 'Assistant A sees the stock levels of shop A');
select is_empty($$ select 1 from public.product_costs $$, 'Assistant A cannot see cost prices');
select throws_ok($$ insert into public.products (shop_id, name, selling_price)
  values ((select v from ids where k = 'shop_a'), 'Matches', 25) $$,
  '42501', null, 'Assistant cannot create products');
update public.products set selling_price = 1 where id = (select v from ids where k = 'anchor');
select is((select selling_price from public.products where id = (select v from ids where k = 'anchor')),
  1150.00::numeric, 'Assistant cannot change prices');
update public.stock_levels set reorder_level = 0;
select is((select reorder_level from public.stock_levels where product_id = (select v from ids where k = 'anchor')),
  5.000::numeric, 'Assistant cannot change the reorder level');
select throws_ok($$ insert into public.product_costs (shop_id, product_id, cost_price)
  values ((select v from ids where k = 'shop_a'), (select v from ids where k = 'dhal'), 300) $$,
  '42501', null, 'Assistant cannot set cost prices');
update public.products set archived_at = now();
select is((select count(*)::int from public.products where archived_at is null), 2, 'Assistant cannot archive products');
update public.products set barcode = '0000000000000' where id = (select v from ids where k = 'anchor');
select is((select barcode from public.products where id = (select v from ids where k = 'anchor')),
  '4792024010012', 'Assistant cannot change a barcode');
update public.product_costs set cost_price = 1;
delete from public.product_costs;

-- ---------------------------------------------------------------- Owner B
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is_empty($$ select 1 from public.products $$, 'Owner B cannot see shop A products');
select is_empty($$ select 1 from public.stock_levels $$, 'Owner B cannot see shop A stock');
select is_empty($$ select 1 from public.product_costs $$, 'Owner B cannot see shop A costs');
select throws_ok($$ insert into public.products (shop_id, name, selling_price)
  values ((select v from ids where k = 'shop_a'), 'Planted', 10) $$,
  '42501', null, 'Owner B cannot create products in shop A');
select throws_ok($$ insert into public.product_costs (shop_id, product_id, cost_price)
  values ((select v from ids where k = 'shop_b'), (select v from ids where k = 'dhal'), 1) $$,
  '23503', null, 'a cost row cannot point at another shop''s product');
select throws_ok($$ insert into public.product_costs (shop_id, product_id, cost_price)
  values ((select v from ids where k = 'shop_a'), (select v from ids where k = 'dhal'), 1) $$,
  '42501', null, 'Owner B cannot add a cost row to shop A');
update public.products set name = 'Hijacked', archived_at = now();
update public.stock_levels set reorder_level = 99;

-- Read back as the database owner, which bypasses RLS.
reset role;
select is((select cost_price from public.product_costs where product_id = (select v from ids where k = 'anchor')),
  980.00::numeric, 'Assistant could not change or delete the cost row');
select results_eq($$ select name, archived_at is null from public.products
     where shop_id = (select v from ids where k = 'shop_a') order by name $$,
  $$ values ('Anchor 400g', true), ('Red dhal (loose)', true) $$,
  'Owner B could not rename or archive shop A products');
select is((select reorder_level from public.stock_levels where product_id = (select v from ids where k = 'anchor')),
  5.000::numeric, 'Owner B could not change shop A reorder levels');

-- ---------------------------------------------------------------- truncate (ignores RLS)
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$ truncate public.product_costs $$, '42501', null, 'cannot truncate product_costs');
select throws_ok($$ truncate public.products cascade $$, '42501', null, 'cannot truncate products');
select throws_ok($$ truncate public.stock_levels $$, '42501', null, 'cannot truncate stock_levels');
select throws_ok($$ truncate public.shops cascade $$, '42501', null, 'cannot truncate shops');
select throws_ok($$ truncate public.shop_members $$, '42501', null, 'cannot truncate shop_members');

-- ---------------------------------------------------------------- archived barcodes
select lives_ok($$ update public.products set archived_at = now() where id = (select v from ids where k = 'anchor') $$,
  'Owner A can archive a product');
select lives_ok($$ insert into public.products (shop_id, name, selling_price, unit, barcode)
  values ((select v from ids where k = 'shop_a'), 'Anchor 400g (new pack)', 1200, 'pack', '4792024010012') $$,
  'an archived product''s barcode can be reused');

-- ---------------------------------------------------------------- removed Assistant (FR-71)
reset role;
update public.shop_members set status = 'removed' where user_id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$ select 1 from public.products $$, 'removed Assistant sees no products');
select is_empty($$ select 1 from public.stock_levels $$, 'removed Assistant sees no stock');

select * from finish();
rollback;
