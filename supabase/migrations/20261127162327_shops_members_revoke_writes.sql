-- PS-112 (FR-73): drop the table-level write grants that shops and shop_members still
-- carry from Supabase's defaults. RLS already blocks these writes (there are no insert
-- or delete policies on shops, and no write policies on shop_members), but grants are
-- the second layer: if a policy were ever loosened by mistake, these grants alone
-- would not let it through. Rule A4 in supabase/tests/database/05_shop_isolation.test.sql
-- requires this.
--
-- register_shop is security definer, so it still creates shops and owner memberships.
-- Later member writes (invite, remove-assistant) also go through functions.

-- shops: keep SELECT and the column-level UPDATE (name, address, phone, logo_path,
-- settings) granted in the foundation migration.
revoke insert, delete on public.shops from authenticated;

-- shop_members: read only from the app.
revoke insert, update, delete on public.shop_members from authenticated;

-- Postgres 17 MAINTAIN (LOCK TABLE, VACUUM, REINDEX ...) came with Supabase's defaults;
-- the app never needs it, and LOCK TABLE could stall every shop's writes.
revoke maintain on public.shops, public.shop_members from authenticated;

-- anon has no policy or flow on either table, so it gets nothing.
revoke all on public.shops, public.shop_members from anon;
