
import { getSupabase } from '@/shared/lib/supabase';
import { fail, ok, type Result } from '@/shared/types';

import {
    parseStockProducts,
    type StockProduct,
} from '../model/stock';

// Get the current stock level of every active product
// belonging to the selected shop.
export async function list(
    shopId: string,
): Promise<Result<StockProduct[]>> {
    try {
        const { data, error } = await getSupabase()
            .from('products')
            .select('id, shop_id, name, unit, stock_levels(qty)')
            .eq('shop_id', shopId)
            .is('archived_at', null)
            .order('name');

        if (error) return fail(error.message);

        const { products, skipped } = parseStockProducts(data ?? []);

        if (skipped > 0) {
            console.warn(
                `stock.list: skipped ${skipped} row(s) that failed validation`,
            );
        }

        return ok(products);
    } catch (error) {
        return fail(error);
    }
}
