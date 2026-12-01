import { z } from 'zod';

import { getSupabase } from '@/shared/lib/supabase';
import { fail, ok, type Result } from '@/shared/types';

import { parseProducts, type NewProduct, type Product } from '../model/product';

// Returned by create when another live product in the shop already has the barcode.
export const BARCODE_TAKEN = 'barcode_taken';

// Returned by create when the caller is not the shop's Owner.
export const NOT_OWNER = 'not_owner';

// Error codes raised by create_product (see its migration).
const PS401_NOT_OWNER = 'PS401';
const PS409_CONFLICT = 'PS409';

// Each function is one database operation, scoped to the shop, returning { data, error }.
export async function list(shopId: string): Promise<Result<Product[]>> {
  try {
    const { data, error } = await getSupabase()
      .from('products')
      .select(
        'id, shop_id, name, selling_price, unit, barcode, categories(name, archived_at), stock_levels(qty, reorder_level)',
      )
      .eq('shop_id', shopId)
      .is('archived_at', null)
      .order('name');
    if (error) return fail(error.message);
    const { products, skipped } = parseProducts(data ?? []);
    if (skipped > 0) console.warn(`products.list: skipped ${skipped} row(s) that failed validation`);
    return ok(products);
  } catch (error) {
    return fail(error);
  }
}

const BarcodeOwnerSchema = z.object({ name: z.string() }).nullable();

// FR-12: the name of the live product that already uses this barcode, or null if none does.
// The product being saved (exceptId) is ignored, so a retry does not find itself.
export async function findNameByBarcode(
  shopId: string,
  barcode: string,
  exceptId: string,
): Promise<Result<string | null>> {
  try {
    const { data, error } = await getSupabase()
      .from('products')
      .select('name')
      .eq('shop_id', shopId)
      .eq('barcode', barcode)
      .neq('id', exceptId)
      .is('archived_at', null)
      .maybeSingle();
    if (error) return fail(error.message);
    const parsed = BarcodeOwnerSchema.safeParse(data);
    if (!parsed.success) return fail(parsed.error);
    return ok(parsed.data?.name ?? null);
  } catch (error) {
    return fail(error);
  }
}

// FR-12: create_product saves the product, its owner-only cost price and its reorder
// level in one transaction, so nothing is ever half-saved. productId is made once per
// form, so a retry after a lost reply returns the same product instead of a duplicate.
export async function create(
  shopId: string,
  productId: string,
  draft: NewProduct,
): Promise<Result<{ id: string }>> {
  try {
    const { data, error } = await getSupabase().rpc('create_product', {
      p_shop_id: shopId,
      p_id: productId,
      p_name: draft.name,
      p_selling_price: draft.selling_price,
      p_unit: draft.unit,
      p_barcode: draft.barcode,
      p_category_id: draft.category_id,
      p_cost_price: draft.cost_price,
      p_reorder_level: draft.reorder_level,
    });
    if (error) {
      if (error.code === PS409_CONFLICT) return fail(BARCODE_TAKEN);
      if (error.code === PS401_NOT_OWNER) return fail(NOT_OWNER);
      return fail(error.message);
    }
    const id = z.guid().safeParse(data);
    if (!id.success) return fail(id.error);
    return ok({ id: id.data });
  } catch (error) {
    return fail(error);
  }
}
