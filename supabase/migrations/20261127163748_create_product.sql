-- PS-51: create_product (PRD FR-12). Saves a product, its owner-only cost price and its
-- reorder level in one transaction, so a dropped connection can never leave a product
-- half-saved. The app calls this instead of writing to the three tables itself.
--
-- Calling it again with the same p_id (a retry after a lost reply) returns that id and
-- saves nothing new.
--
-- Errors:
--   PS401  the caller is not the Owner of p_shop_id
--   PS409  another live product in the shop already uses p_barcode
-- Check constraint failures (blank name, price of zero or less, negative cost) raise
-- their usual 23514 and nothing is saved.

create function public.create_product(
  p_shop_id       uuid,
  p_id            uuid,
  p_name          text,
  p_selling_price numeric,
  p_unit          text,
  p_barcode       text,
  p_category_id   uuid,
  p_cost_price    numeric,
  p_reorder_level numeric
)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id         uuid := coalesce(p_id, gen_random_uuid());
  v_constraint text;
begin
  if not app.is_owner(p_shop_id) then
    raise exception 'Only the shop owner can add products' using errcode = 'PS401';
  end if;

  begin
    insert into public.products (id, shop_id, name, selling_price, unit, barcode, category_id)
    values (v_id, p_shop_id, p_name, p_selling_price, coalesce(p_unit, 'piece'), p_barcode, p_category_id);
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    -- A retry of a save whose reply was lost: the product is already there, so return it
    -- instead of creating a duplicate or reporting its own barcode as taken.
    if v_constraint = 'products_pkey'
       and exists (select 1 from public.products where id = v_id and shop_id = p_shop_id) then
      return v_id;
    end if;
    if v_constraint = 'products_shop_barcode_active' then
      raise exception 'Barcode is already used by another product' using errcode = 'PS409';
    end if;
    raise;
  end;

  if p_cost_price is not null then
    insert into public.product_costs (shop_id, product_id, cost_price)
    values (p_shop_id, v_id, p_cost_price);
  end if;

  -- The stock row was created by the products_create_stock_level trigger
  -- (see 20261125191903_products_stock.sql).
  if p_reorder_level is not null then
    update public.stock_levels
       set reorder_level = p_reorder_level
     where shop_id = p_shop_id and product_id = v_id;
  end if;

  return v_id;
end;
$$;

revoke all on function public.create_product(uuid, uuid, text, numeric, text, text, uuid, numeric, numeric)
  from public, anon;
grant execute on function public.create_product(uuid, uuid, text, numeric, text, text, uuid, numeric, numeric)
  to authenticated;
