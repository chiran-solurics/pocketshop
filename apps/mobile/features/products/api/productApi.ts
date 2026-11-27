import { newId } from '@/shared/lib/ids';
import { getSupabase } from '@/shared/lib/supabase';
import { fail, ok, type Result } from '@/shared/types';

import { parseProducts, type NewProduct, type Product } from '../model/product';

// Returned by create when another live product in the shop already has the barcode.
export const BARCODE_TAKEN = 'barcode_taken';

// Postgres unique_violation, raised by products_shop_barcode_active.
const UNIQUE_VIOLATION = '23505';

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

// FR-12: the name of the live product that already uses this barcode, or null if none does.
export async function findNameByBarcode(shopId: string, barcode: string): Promise<Result<string | null>> {
  try {
    const { data, error } = await getSupabase()
      .from('products')
      .select('name')
      .eq('shop_id', shopId)
      .eq('barcode', barcode)
      .is('archived_at', null)
      .maybeSingle();
    if (error) return fail(error.message);
    return ok(typeof data?.name === 'string' ? data.name : null);
  } catch (error) {
    return fail(error);
  }
}

// FR-12: creates the product, then its owner-only cost price and its reorder level.
// These are three writes. If a later one fails, the new product is archived so a
// half-saved product never shows up in the catalogue, and its barcode is released.
export async function create(draft: NewProduct): Promise<Result<{ id: string }>> {
  try {
    const supabase = getSupabase();
    const id = newId();

    const inserted = await supabase.from('products').insert({
      id,
      shop_id: draft.shop_id,
      name: draft.name,
      selling_price: draft.selling_price,
      unit: draft.unit,
      barcode: draft.barcode,
      category_id: draft.category_id,
    });
    if (inserted.error) {
      return fail(inserted.error.code === UNIQUE_VIOLATION ? BARCODE_TAKEN : inserted.error.message);
    }

    const extras = await saveCostAndReorderLevel(draft, id);
    if (extras !== null) {
      await supabase
        .from('products')
        .update({ archived_at: new Date().toISOString() })
        .eq('shop_id', draft.shop_id)
        .eq('id', id);
      return fail(extras);
    }
    return ok({ id });
  } catch (error) {
    return fail(error);
  }
}

// Returns an error message, or null when both optional writes succeeded or were not needed.
async function saveCostAndReorderLevel(draft: NewProduct, productId: string): Promise<string | null> {
  const supabase = getSupabase();
  if (draft.cost_price !== null) {
    const { error } = await supabase
      .from('product_costs')
      .insert({ shop_id: draft.shop_id, product_id: productId, cost_price: draft.cost_price });
    if (error) return error.message;
  }
  if (draft.reorder_level !== null) {
    const { error } = await supabase
      .from('stock_levels')
      .update({ reorder_level: draft.reorder_level })
      .eq('shop_id', draft.shop_id)
      .eq('product_id', productId);
    if (error) return error.message;
  }
  return null;
}
