import { getSupabase } from '@/shared/lib/supabase';
import { fail, ok, type Result } from '@/shared/types';

import { parseCategories, type Category } from '../model/category';

// The shop's live categories, sorted by name, including ones with no products yet.
export async function list(shopId: string): Promise<Result<Category[]>> {
  try {
    const { data, error } = await getSupabase()
      .from('categories')
      .select('id, shop_id, name')
      .eq('shop_id', shopId)
      .is('archived_at', null)
      .order('name');
    if (error) return fail(error.message);
    const { categories, skipped } = parseCategories(data ?? []);
    if (skipped > 0) console.warn(`categories.list: skipped ${skipped} row(s) that failed validation`);
    return ok(categories);
  } catch (error) {
    return fail(error);
  }
}
