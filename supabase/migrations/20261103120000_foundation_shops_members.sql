-- PS-36: first migration. Shops, shop members, the RLS helper functions and
-- register_shop (Architecture v1.0, sections 4 and 5).
--
-- Rules every later migration follows:
--   * every table has RLS enabled (checked by supabase/tests/database/00_rls_enabled.test.sql)
--   * every table except risk_model_versions has shop_id, with an index and a foreign key to shops
--   * policies use (select auth.uid()), not auth.uid()
--   * tables written only through functions get no insert, update or delete policy

create schema if not exists app;
grant usage on schema app to authenticated;

-- ---------------------------------------------------------------- shops
create table public.shops (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (length(trim(name)) between 1 and 120),
  address          text,
  phone            text,
  logo_path        text,
  settings         jsonb not null default '{}'::jsonb,
  next_device_code text not null default 'A',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.shops is 'One row per shop. Created only through register_shop.';
comment on column public.shops.settings is 'Credit period, sell-by default, expiry lead time, assistant discount max, allow unlisted items, alert time, bill language (FR-76 to FR-79).';

-- ---------------------------------------------------------------- shop_members
create table public.shop_members (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shops (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null check (role in ('owner', 'assistant')),
  display_name text not null check (length(trim(display_name)) between 1 and 80),
  status       text not null default 'active' check (status in ('active', 'removed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (shop_id, user_id)
);

create index shop_members_shop_id_idx on public.shop_members (shop_id);
create index shop_members_user_id_idx on public.shop_members (user_id);

comment on table public.shop_members is 'A user''s role in a shop (FR-66, FR-70, FR-71). A user can belong to more than one shop.';

-- ---------------------------------------------------------------- updated_at
create function app.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger shops_set_updated_at before update on public.shops
  for each row execute function app.set_updated_at();
create trigger shop_members_set_updated_at before update on public.shop_members
  for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------- helpers (Architecture 5.2)
create function app.is_member(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shop_members m
    where m.shop_id = p_shop and m.user_id = (select auth.uid())
      and m.status = 'active');
$$;

create function app.is_owner(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shop_members m
    where m.shop_id = p_shop and m.user_id = (select auth.uid())
      and m.status = 'active' and m.role = 'owner');
$$;

revoke all on function app.is_member(uuid) from public;
revoke all on function app.is_owner(uuid) from public;
grant execute on function app.is_member(uuid) to authenticated;
grant execute on function app.is_owner(uuid) to authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;

-- Members see their shop; only the Owner edits it. Shops are created by
-- register_shop and never deleted from the app, so no insert or delete policy.
create policy shops_select on public.shops
  for select to authenticated using (app.is_member(id));
create policy shops_update on public.shops
  for update to authenticated using (app.is_owner(id)) with check (app.is_owner(id));

-- Members see who else is in their shop. Rows are written only by functions
-- (register_shop now; invite and remove-assistant later), so no write policies.
create policy shop_members_select on public.shop_members
  for select to authenticated using (app.is_member(shop_id));

-- The Owner may edit only these columns. next_device_code is moved only by
-- register_device (later), and ids and timestamps never change from the app.
-- (A column-level revoke does nothing while a table-level grant exists, so we
-- revoke the table grant and grant the editable columns back.)
revoke update on public.shops from authenticated, anon;
grant update (name, address, phone, logo_path, settings) on public.shops to authenticated;

-- ---------------------------------------------------------------- register_shop (FR-66)
create function public.register_shop(p_shop_name text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_shop uuid;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  insert into public.shops (name) values (trim(p_shop_name))
  returning id into v_shop;

  insert into public.shop_members (shop_id, user_id, role, display_name)
  values (v_shop, v_user, 'owner', trim(p_display_name));

  return v_shop;
end;
$$;

revoke all on function public.register_shop(text, text) from public, anon;
grant execute on function public.register_shop(text, text) to authenticated;
