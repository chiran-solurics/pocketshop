
import {
    StockProductSchema,
    parseStockProducts,
    isNegativeStock,
    filterStockProducts,
    getStockStatus,
} from './stock';

const PRODUCT_ID = '6f1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f';
const SHOP_ID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

function row(
    qty: number,
    overrides: Record<string, unknown> = {},
) {
    return {
        id: PRODUCT_ID,
        shop_id: SHOP_ID,
        name: 'Anchor 400g',
        unit: 'pack',
        stock_levels: { qty },
        ...overrides,
    };
}

describe('StockProductSchema', () => {
    it('accepts positive stock quantities', () => {
        expect(StockProductSchema.parse(row(10)).qty).toBe(10);
    });

    it('accepts zero stock quantities', () => {
        expect(StockProductSchema.parse(row(0)).qty).toBe(0);
    });

    it('accepts negative stock quantities', () => {
        expect(StockProductSchema.parse(row(-5)).qty).toBe(-5);
    });

    it('flattens the stock_levels quantity', () => {
        const parsed = StockProductSchema.parse(row(4));

        expect(parsed.qty).toBe(4);
        expect(parsed).not.toHaveProperty('stock_levels');
    });

    it('rejects an invalid product unit', () => {
        expect(
            StockProductSchema.safeParse(row(4, { unit: 'dozen' })).success,
        ).toBe(false);
    });

    it('rejects a missing stock_levels relationship', () => {
        expect(
            StockProductSchema.safeParse(row(4, { stock_levels: null })).success,
        ).toBe(false);
    });
});

describe('parseStockProducts', () => {
    it('keeps valid products and skips invalid products', () => {
        const { products, skipped } = parseStockProducts([
            row(5),
            row(-2, {
                id: '7a1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f',
            }),
            row(3, { unit: 'dozen' }),
        ]);

        expect(products).toHaveLength(2);
        expect(products.map((product) => product.qty)).toEqual([5, -2]);
        expect(skipped).toBe(1);
    });

    it('counts a product without a stock relationship as skipped', () => {
        const { products, skipped } = parseStockProducts([
            row(5),
            row(0, { stock_levels: null }),
        ]);

        expect(products).toHaveLength(1);
        expect(skipped).toBe(1);
    });
});

describe('isNegativeStock', () => {
    it('returns true for negative quantities', () => {
        expect(isNegativeStock(-1)).toBe(true);
        expect(isNegativeStock(-10)).toBe(true);
    });

    it('returns false for zero and positive quantities', () => {
        expect(isNegativeStock(0)).toBe(false);
        expect(isNegativeStock(1)).toBe(false);
        expect(isNegativeStock(100)).toBe(false);
    });
});

describe('getStockStatus', () => {
    it('returns negative for negative quantities', () => {
        expect(getStockStatus(-1)).toBe('negative');
        expect(getStockStatus(-10)).toBe('negative');
    });

    it('returns outOfStock for zero quantity', () => {
        expect(getStockStatus(0)).toBe('outOfStock');
    });

    it('returns inStock for positive quantities', () => {
        expect(getStockStatus(1)).toBe('inStock');
        expect(getStockStatus(100)).toBe('inStock');
    });
});

describe('filterStockProducts', () => {
    const products = [
        StockProductSchema.parse(row(5)),
        StockProductSchema.parse(
            row(-2, {
                id: '7a1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f',
                name: 'Red Dhal',
            }),
        ),
        StockProductSchema.parse(
            row(10, {
                id: '8a1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f',
                name: ' தேங்காய் எண்ணெய்',
            }),
        ),
        StockProductSchema.parse(
            row(3, {
                id: '9a1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f',
                name: 'ශ්‍රී ලංකා තේ',
            }),
        ),
    ];

    it('returns all products for an empty query', () => {
        expect(filterStockProducts(products, '')).toEqual(products);
        expect(filterStockProducts(products, '   ')).toEqual(products);
    });

    it('matches product names ignoring case', () => {
        expect(filterStockProducts(products, 'RED DHAL')).toEqual([products[1]]);
    });

    it('matches partial product names', () => {
        expect(filterStockProducts(products, 'chor')).toEqual([products[0]]);
        expect(filterStockProducts(products, 'Anchor')).toEqual([products[0]]);
        expect(filterStockProducts(products, 'xyz')).toEqual([]);
    });

    it('normalizes repeated spaces in the query', () => {
        expect(filterStockProducts(products, 'Red   Dhal')).toEqual([products[1]]);
    });

    it('matches Sinhala names with or without zero-width joiners', () => {
        expect(filterStockProducts(products, 'ශ්රී ලංකා තේ')).toEqual([products[3]]);
        expect(filterStockProducts(products, 'ශ්‍රී ලංකා තේ')).toEqual([products[3]]);
    });

    it('matches Tamil product names', () => {
        expect(filterStockProducts(products, 'எண்ணெய்')).toEqual([products[2]]);
    });
});
