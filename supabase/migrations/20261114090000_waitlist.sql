-- Landing page early access list (CW1 landing page, apps/landing).
--
-- Visitors on the website add themselves with the publishable (anon) key.
-- Nobody can read the list through the API: there is no select policy, so
-- only the team reads it, in the Supabase dashboard (service role).
-- Not shop data, so it has no shop_id.

create table public.waitlist (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) between 1 and 80),
  shop_name  text not null check (length(trim(shop_name)) between 1 and 120),
  phone      text not null check (phone ~ '^[+0-9][0-9 -]{8,19}$'),
  email      text check (email is null or (length(email) <= 160 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$')),
  town       text not null check (length(trim(town)) between 1 and 80),
  shop_type  text check (shop_type is null or length(shop_type) <= 40),
  consent    boolean not null check (consent),
  source     text not null default 'landing' check (length(source) <= 40),
  created_at timestamptz not null default now()
);

comment on table public.waitlist is 'Early access sign-ups from the landing page. Insert-only for anon; read by the team in the dashboard.';

alter table public.waitlist enable row level security;

-- Insert only. Columns id and created_at are always set by the database.
revoke all on table public.waitlist from anon, authenticated;
grant insert (name, shop_name, phone, email, town, shop_type, consent, source)
  on table public.waitlist to anon;

create policy waitlist_insert_anon on public.waitlist
  for insert to anon
  with check (consent);
