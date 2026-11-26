-- PS-123: product categories (PRD FR-12, FR-14). A product has at most one category.
-- Categories are archived, never deleted, like products.

-- ---------------------------------------------------------------- categories
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops (id) on delete cascade,
  name        text not null check (name = trim(name) and length(name) between 1 and 60),
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now(),
  archived_at timestamptz,
  -- Lets products reference (shop_id, id), so a product can never use another shop's
  -- category. Also serves as the shop_id index.
  unique (shop_id, id)
);

-- "Dairy" and "dairy" cannot both be live in one shop; archiving releases the name.
create unique index categories_shop_name_active on public.categories (shop_id, lower(name))
  where archived_at is null;

comment on table public.categories is 'Product categories per shop (FR-12, FR-14). Archived, never deleted.';

create trigger categories_set_updated_at before update on public.categories
  for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------- products.category_id
-- Null means no category. Categories are never deleted, so no on delete action.
alter table public.products add column category_id uuid;
alter table public.products add constraint products_category_fkey
  foreign key (shop_id, category_id) references public.categories (shop_id, id);

create index products_shop_category_idx on public.products (shop_id, category_id);

-- ---------------------------------------------------------------- RLS
alter table public.categories enable row level security;

-- Members read; only the Owner creates, renames and archives (FR-12, FR-70). No delete.
create policy categories_select on public.categories
  for select to authenticated using (app.is_member(shop_id));
create policy categories_insert on public.categories
  for insert to authenticated with check (app.is_owner(shop_id));
create policy categories_update on public.categories
  for update to authenticated using (app.is_owner(shop_id)) with check (app.is_owner(shop_id));

-- ---------------------------------------------------------------- grants
-- Same pattern as products: revoke the defaults (including TRUNCATE, which ignores RLS),
-- then grant back select and the editable columns.
revoke all on public.categories from anon, authenticated;
grant select on public.categories to authenticated;
grant insert (id, shop_id, name) on public.categories to authenticated;
grant update (name, archived_at) on public.categories to authenticated;

grant insert (category_id), update (category_id) on public.products to authenticated;
