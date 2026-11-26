-- PS-123: products, stock_levels and product_costs (Architecture v1.0, sections 4 and 5;
-- PRD FR-12, FR-13, FR-18, FR-21). Category and default sell-by period come in their
-- own migrations later.
--
-- * products holds no cost and no stock, so every member can read all of it.
-- * stock_levels.qty is changed only by functions (complete_sale, adjust_stock, ...).
--   The Owner may edit reorder_level only.
-- * product_costs is owner-only (AD-3) and is never cached on the phone (AD-11).

-- ---------------------------------------------------------------- products
create table public.products (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null references public.shops (id) on delete cascade,
  name          text not null check (length(trim(name)) between 1 and 120),
  selling_price numeric(12,2) not null check (selling_price > 0),
  unit          text not null default 'piece'
                check (unit in ('piece', 'pack', 'kg', 'g', 'litre', 'ml', 'metre', 'box')),
  -- Stored trimmed, so ' 4792' and '4792' can never both exist.
  barcode       text check (barcode = trim(barcode) and length(barcode) > 0),
  created_at    timestamptz not null default now(),
  created_by    uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at    timestamptz not null default now(),
  archived_at   timestamptz,
  -- Lets stock_levels and product_costs reference (shop_id, id), so a row can never
  -- point at another shop's product. Also serves as the shop_id index.
  unique (shop_id, id)
);

-- FR-12: a barcode already used by another product in the shop is rejected. Only live
-- products count, so archiving a product releases its barcode for a new one.
create unique index products_shop_barcode_active on public.products (shop_id, barcode)
  where archived_at is null;

comment on table public.products is 'The shop''s catalogue (FR-12, FR-13). Archived, never deleted.';

-- ---------------------------------------------------------------- stock_levels
create table public.stock_levels (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null references public.shops (id) on delete cascade,
  product_id    uuid not null,
  -- No check: stock may go negative so a sale is never blocked (FR-18, AD-8).
  qty           numeric(12,3) not null default 0,
  -- Null means no low-stock alert (FR-21).
  reorder_level numeric(12,3) check (reorder_level >= 0),
  created_at    timestamptz not null default now(),
  created_by    uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at    timestamptz not null default now(),
  -- No archived_at: a stock row follows its product's archived_at.
  -- One row per product. (shop_id, product_id) rather than product_id alone so PostgREST
  -- sees a one-to-one link and embeds it as an object; a product id has one shop, so
  -- the two are equivalent. Its index also serves as the shop_id index.
  unique (shop_id, product_id),
  foreign key (shop_id, product_id) references public.products (shop_id, id) on delete cascade
);

comment on table public.stock_levels is 'Current stock per product. qty changes only inside functions that also write stock_movements.';

-- ---------------------------------------------------------------- product_costs
create table public.product_costs (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops (id) on delete cascade,
  product_id  uuid not null,
  cost_price  numeric(12,2) not null check (cost_price >= 0),
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now(),
  unique (shop_id, product_id),
  foreign key (shop_id, product_id) references public.products (shop_id, id) on delete cascade
);

comment on table public.product_costs is 'Owner-only cost price (AD-3). No row means no cost price set (FR-12). Never stored on the phone (AD-11).';

-- ---------------------------------------------------------------- triggers
create trigger products_set_updated_at before update on public.products
  for each row execute function app.set_updated_at();
create trigger stock_levels_set_updated_at before update on public.stock_levels
  for each row execute function app.set_updated_at();
create trigger product_costs_set_updated_at before update on public.product_costs
  for each row execute function app.set_updated_at();

-- Every product gets its stock row at once, so the app never inserts into stock_levels.
create function app.create_stock_level() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.stock_levels (shop_id, product_id) values (new.shop_id, new.id);
  return new;
end;
$$;

revoke all on function app.create_stock_level() from public;

create trigger products_create_stock_level after insert on public.products
  for each row execute function app.create_stock_level();

-- ---------------------------------------------------------------- RLS
alter table public.products enable row level security;
alter table public.stock_levels enable row level security;
alter table public.product_costs enable row level security;

-- products: members read; only the Owner creates and edits (FR-12, FR-13, FR-70).
create policy products_select on public.products
  for select to authenticated using (app.is_member(shop_id));
create policy products_insert on public.products
  for insert to authenticated with check (app.is_owner(shop_id));
create policy products_update on public.products
  for update to authenticated using (app.is_owner(shop_id)) with check (app.is_owner(shop_id));

-- stock_levels: members read; only the Owner edits, and only reorder_level (see grants).
-- Rows are inserted by the trigger above, so no insert or delete policy.
create policy stock_levels_select on public.stock_levels
  for select to authenticated using (app.is_member(shop_id));
create policy stock_levels_update on public.stock_levels
  for update to authenticated using (app.is_owner(shop_id)) with check (app.is_owner(shop_id));

-- product_costs: Owner only, for everything (FR-14, FR-70).
create policy product_costs_select on public.product_costs
  for select to authenticated using (app.is_owner(shop_id));
create policy product_costs_insert on public.product_costs
  for insert to authenticated with check (app.is_owner(shop_id));
create policy product_costs_update on public.product_costs
  for update to authenticated using (app.is_owner(shop_id)) with check (app.is_owner(shop_id));
create policy product_costs_delete on public.product_costs
  for delete to authenticated using (app.is_owner(shop_id));

-- ---------------------------------------------------------------- grants
-- Column-level grants only work once the table-level grant is gone (see the foundation
-- migration). ids, shop_id, created_* and qty never change from the app. Revoking
-- everything also drops Supabase's default TRUNCATE, REFERENCES and TRIGGER;
-- TRUNCATE in particular ignores RLS.
revoke all on public.products, public.stock_levels, public.product_costs from anon, authenticated;
grant select on public.products, public.stock_levels, public.product_costs to authenticated;

grant insert (id, shop_id, name, selling_price, unit, barcode) on public.products to authenticated;
grant update (name, selling_price, unit, barcode, archived_at) on public.products to authenticated;

grant update (reorder_level) on public.stock_levels to authenticated;

grant insert (shop_id, product_id, cost_price) on public.product_costs to authenticated;
grant update (cost_price) on public.product_costs to authenticated;
grant delete on public.product_costs to authenticated;
