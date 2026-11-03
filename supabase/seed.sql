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
