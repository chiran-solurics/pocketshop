
import { z } from 'zod';

import { UNITS } from '@/features/products/model/product';

export const StockProductSchema = z.object({
    id: z.guid(),
    shop_id: z.guid(),
    name: z.string(),
    unit: z.enum(UNITS),
    stock_levels: z.object({
        qty: z.number(),
    }),
}).transform(({ stock_levels, ...product }) => ({
    ...product,
    qty: stock_levels.qty,
}));

export type StockProduct = z.output<
    typeof StockProductSchema
>;

export function parseStockProducts(
    rows: readonly unknown[],
): {
    products: StockProduct[];
    skipped: number;
} {
    const products: StockProduct[] = [];

    for (const row of rows) {
        const parsed = StockProductSchema.safeParse(row);

        if (parsed.success) {
            products.push(parsed.data);
        }
    }

    return {
        products,
        skipped: rows.length - products.length,
    };
}

export function isNegativeStock(qty: number): boolean {
    return qty < 0;
}
