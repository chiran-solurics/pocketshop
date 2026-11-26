import { z } from 'zod';

import { getSupabase } from '@/shared/lib/supabase';
import { fail, ok, type Result } from '@/shared/types';

import { ProductSchema, type Product } from '../model/product';

// Each function is one database operation, scoped to the shop, returning { data, error }.
export async function list(shopId: string): Promise<Result<Product[]>> {
  try {
    const { data, error } = await getSupabase()
      .from('products')
      .select('id, shop_id, name, selling_price, unit, barcode, stock_levels(qty, reorder_level)')
      .eq('shop_id', shopId)
      .is('archived_at', null)
      .order('name');
    if (error) return fail(error.message);
    return ok(z.array(ProductSchema).parse(data));
  } catch (error) {
    return fail(error);
  }
}
