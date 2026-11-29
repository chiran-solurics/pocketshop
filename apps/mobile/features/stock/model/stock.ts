
import { z } from 'zod';

import { normalizeForSearch } from '@/shared/lib/search';
import { UNITS } from '@/shared/types';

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

export type StockProduct = z.output<typeof StockProductSchema>;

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

export type StockStatus = 'negative' | 'outOfStock' | 'inStock';

export function getStockStatus(qty: number): StockStatus {
    if (isNegativeStock(qty)) {
        return 'negative';
    }

    if (qty === 0) {
        return 'outOfStock';
    }

    return 'inStock';
}

export function filterStockProducts(
    products: readonly StockProduct[],
    query: string,
): StockProduct[] {
    const normalizedQuery = normalizeForSearch(query);

    if (!normalizedQuery) {
        return [...products];
    }

    return products.filter((product) =>
        normalizeForSearch(product.name).includes(normalizedQuery),
    );
}
