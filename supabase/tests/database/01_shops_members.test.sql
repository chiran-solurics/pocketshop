-- Shop isolation and roles for shops and shop_members (Architecture 5.6).
begin;
select plan(12);

-- Three users: Owner and Assistant of shop A, and the Owner of shop B.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner.a@pocketshop.test'),
  ('22222222-2222-2222-2222-222222222222', 'assistant.a@pocketshop.test'),
  ('33333333-3333-3333-3333-333333333333', 'owner.b@pocketshop.test');

create temporary table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated, anon;

-- Owner A registers a shop.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into ids values ('shop_a', public.register_shop('Kelum Stores', 'Kelum'));

-- Owner B registers a shop.
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
insert into ids values ('shop_b', public.register_shop('Nimal Grocery', 'Nimal'));

-- Add the Assistant to shop A (as the database owner; invitations come later).
reset role;
insert into public.shop_members (shop_id, user_id, role, display_name)
  select v, '22222222-2222-2222-2222-222222222222', 'assistant', 'Saman' from ids where k = 'shop_a';

-- Owner A
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select results_eq($$ select name from public.shops $$, array['Kelum Stores'], 'Owner A sees only shop A');
select is((select count(*)::int from public.shop_members), 2, 'Owner A sees both members of shop A');
select lives_ok($$ update public.shops set address = 'Main Street' where id = (select v from ids where k = 'shop_a') $$, 'Owner A can update shop A');
select is((select address from public.shops), 'Main Street', 'the update was applied');
select throws_ok($$ update public.shops set next_device_code = 'Z' $$, '42501', null, 'Owner cannot move the device-code counter');

-- Assistant A
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select results_eq($$ select name from public.shops $$, array['Kelum Stores'], 'Assistant A sees shop A');
update public.shops set address = 'Changed by assistant';
select is((select address from public.shops), 'Main Street', 'Assistant cannot change shop settings');
-- Since PS-112 authenticated has no INSERT grant on shop_members, so this proves the
-- missing grant (the first layer), not the policy. A4 in 05_shop_isolation guards it.
select throws_ok($$ insert into public.shop_members (shop_id, user_id, role, display_name)
  values ((select v from ids where k = 'shop_a'), '22222222-2222-2222-2222-222222222222', 'owner', 'x') $$,
  '42501', null, 'Assistant cannot add members directly');

-- Owner B
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select results_eq($$ select name from public.shops $$, array['Nimal Grocery'], 'Owner B cannot see shop A');
select is((select count(*)::int from public.shop_members where shop_id = (select v from ids where k = 'shop_a')), 0, 'Owner B cannot see shop A members');

-- Removed Assistant loses access at once (FR-71)
reset role;
update public.shop_members set status = 'removed' where user_id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is_empty($$ select 1 from public.shops $$, 'removed Assistant sees no shop');

-- Signed-out callers cannot register a shop
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$ select public.register_shop('x', 'y') $$, '42501', null, 'anon cannot call register_shop');

select * from finish();
rollback;
