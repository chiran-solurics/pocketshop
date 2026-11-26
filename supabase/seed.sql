-- Local development data only. Loaded by `pnpm supabase db reset`; never run on the cloud project.
-- Sign in locally with:
--   owner@pocketshop.test     / password123  (Owner of Demo Stores)
--   assistant@pocketshop.test / password123  (Assistant of Demo Stores)

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
) values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated',
   'owner@pocketshop.test', crypt('password123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated',
   'assistant@pocketshop.test', crypt('password123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
  from auth.users u
 where u.email in ('owner@pocketshop.test', 'assistant@pocketshop.test');

insert into public.shops (id, name, address, phone)
values ('5b000000-0000-0000-0000-000000000001', 'Demo Stores', '12 Galle Road, Colombo 03', '0771234567');

insert into public.shop_members (shop_id, user_id, role, display_name) values
  ('5b000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', 'Demo Owner'),
  ('5b000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'assistant', 'Demo Assistant');

-- Sample catalogue for Demo Stores. Each insert also creates a stock_levels row (qty 0)
-- through the trigger; the stock and reorder levels below stand in for real deliveries.
insert into public.products (id, shop_id, name, selling_price, unit, barcode) values
  ('9d000000-0000-0000-0000-000000000001', '5b000000-0000-0000-0000-000000000001', 'Anchor full cream milk powder 400g', 1150.00, 'pack', '4792024010012'),
  ('9d000000-0000-0000-0000-000000000002', '5b000000-0000-0000-0000-000000000001', 'Red dhal (loose)', 380.00, 'kg', null),
  ('9d000000-0000-0000-0000-000000000003', '5b000000-0000-0000-0000-000000000001', 'Matches (box of 10)', 120.00, 'box', null),
  ('9d000000-0000-0000-0000-000000000004', '5b000000-0000-0000-0000-000000000001', 'Coconut oil', 920.00, 'litre', null);

update public.stock_levels set qty = 24, reorder_level = 6 where product_id = '9d000000-0000-0000-0000-000000000001';
update public.stock_levels set qty = 3.250, reorder_level = 5 where product_id = '9d000000-0000-0000-0000-000000000002';
update public.stock_levels set qty = 40 where product_id = '9d000000-0000-0000-0000-000000000003';
update public.stock_levels set qty = -1.500, reorder_level = 2 where product_id = '9d000000-0000-0000-0000-000000000004';

insert into public.product_costs (shop_id, product_id, cost_price) values
  ('5b000000-0000-0000-0000-000000000001', '9d000000-0000-0000-0000-000000000001', 980.00),
  ('5b000000-0000-0000-0000-000000000001', '9d000000-0000-0000-0000-000000000002', 310.00);

-- Categories for Demo Stores. Hardware has no products yet, and the matches have no
-- category, so both cases show up locally.
insert into public.categories (id, shop_id, name) values
  ('ca000000-0000-0000-0000-000000000001', '5b000000-0000-0000-0000-000000000001', 'Dairy'),
  ('ca000000-0000-0000-0000-000000000002', '5b000000-0000-0000-0000-000000000001', 'Grocery'),
  ('ca000000-0000-0000-0000-000000000003', '5b000000-0000-0000-0000-000000000001', 'Hardware');

update public.products set category_id = 'ca000000-0000-0000-0000-000000000001'
 where id = '9d000000-0000-0000-0000-000000000001';
update public.products set category_id = 'ca000000-0000-0000-0000-000000000002'
 where id in ('9d000000-0000-0000-0000-000000000002', '9d000000-0000-0000-0000-000000000004');
