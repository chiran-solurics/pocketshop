-- The landing page waitlist: anon can add a row but never read one.
begin;
select plan(6);

set local role anon;

select lives_ok(
  $$ insert into public.waitlist (name, shop_name, phone, email, town, shop_type, consent)
     values ('Kumara', 'Kumara Hardware', '077 123 4567', 'kumara@example.com', 'Kadawatha', 'Hardware', true) $$,
  'anon can join the waitlist'
);

select throws_ok(
  $$ insert into public.waitlist (name, shop_name, phone, town, consent)
     values ('Kumara', 'Kumara Hardware', '077 123 4567', 'Kadawatha', false) $$,
  NULL, NULL,
  'a row without consent is refused'
);

select throws_ok(
  $$ insert into public.waitlist (name, shop_name, phone, town, consent)
     values ('Kumara', 'Kumara Hardware', 'call me', 'Kadawatha', true) $$,
  '23514', NULL,
  'a phone number that is not digits is refused'
);

select throws_ok(
  $$ select * from public.waitlist $$,
  '42501', NULL,
  'anon cannot read the waitlist'
);

select throws_ok(
  $$ update public.waitlist set name = 'x' $$,
  '42501', NULL,
  'anon cannot change the waitlist'
);

reset role;
set local role authenticated;

select throws_ok(
  $$ select * from public.waitlist $$,
  '42501', NULL,
  'signed-in app users cannot read the waitlist either'
);

reset role;
select * from finish();
rollback;
