import { isLowStock, NewProductSchema, parseProducts, ProductSchema, type Product } from './product';

const base: Product = {
  id: '6f1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f',
  shop_id: '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
  name: 'Anchor 400g',
  selling_price: 1150,
  unit: 'pack',
  barcode: null,
  category: null,
  qty: 4,
  reorder_level: 5,
};

// The shape the products list returns, with stock_levels embedded.
function row(overrides: Record<string, unknown> = {}) {
  const { qty, reorder_level, category: _category, ...fields } = base;
  return { ...fields, categories: null, stock_levels: { qty, reorder_level }, ...overrides };
}

describe('isLowStock', () => {
  it('is true at or below the reorder level', () => {
    expect(isLowStock(base)).toBe(true);
    expect(isLowStock({ ...base, qty: 5 })).toBe(true);
    expect(isLowStock({ ...base, qty: -2 })).toBe(true);
  });

  it('is false above the level or when no level is set', () => {
    expect(isLowStock({ ...base, qty: 6 })).toBe(false);
    expect(isLowStock({ ...base, reorder_level: null })).toBe(false);
  });
});

describe('ProductSchema', () => {
  it('flattens the embedded stock_levels row', () => {
    expect(ProductSchema.parse(row())).toEqual(base);
  });

  it('accepts the local seed ids, which have no version nibble', () => {
    expect(ProductSchema.safeParse(row({ shop_id: '5b000000-0000-0000-0000-000000000001' })).success).toBe(true);
  });

  it('keeps a name the database accepted exactly as stored', () => {
    expect(ProductSchema.parse(row({ name: '\tTea' })).name).toBe('\tTea');
    expect(ProductSchema.safeParse(row({ name: '\t' })).success).toBe(true);
  });
});

describe('ProductSchema categories', () => {
  it('maps the embedded category to its name', () => {
    const parsed = ProductSchema.parse(row({ categories: { name: 'Dairy', archived_at: null } }));
    expect(parsed.category).toBe('Dairy');
    expect(parsed).not.toHaveProperty('categories');
  });

  it('gives no category when the product has none', () => {
    expect(ProductSchema.parse(row({ categories: null })).category).toBeNull();
    const { categories: _categories, ...noEmbed } = row();
    expect(ProductSchema.parse(noEmbed).category).toBeNull();
  });

  it('gives no category when the category is archived', () => {
    const archived = { name: 'Dairy', archived_at: '2026-11-20T08:00:00+00:00' };
    expect(ProductSchema.parse(row({ categories: archived })).category).toBeNull();
  });
});

describe('parseProducts', () => {
  it('skips a row with no stock_levels embed and keeps the rest', () => {
    const { products, skipped } = parseProducts([
      row(),
      row({ id: '7a1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f', stock_levels: null }),
    ]);
    expect(products).toEqual([base]);
    expect(skipped).toBe(1);
  });

  it('skips a row that fails validation without hiding the others', () => {
    const { products, skipped } = parseProducts([row({ unit: 'dozen' }), row({ name: '\tTea' })]);
    expect(products.map((p) => p.name)).toEqual(['\tTea']);
    expect(skipped).toBe(1);
  });
});

describe('NewProductSchema (FR-12)', () => {
  const draft = { shop_id: base.shop_id, name: 'Red dhal', selling_price: 380 };

  it('defaults the unit to piece and the barcode to none', () => {
    expect(NewProductSchema.parse(draft)).toEqual({ ...draft, unit: 'piece', barcode: null, category_id: null });
  });

  it('treats a blank barcode field as no barcode', () => {
    expect(NewProductSchema.parse({ ...draft, barcode: '' }).barcode).toBeNull();
    expect(NewProductSchema.parse({ ...draft, barcode: '   ' }).barcode).toBeNull();
  });

  it('accepts a category id or none', () => {
    const categoryId = '7b1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f';
    expect(NewProductSchema.parse({ ...draft, category_id: categoryId }).category_id).toBe(categoryId);
    expect(NewProductSchema.parse({ ...draft, category_id: null }).category_id).toBeNull();
    expect(NewProductSchema.safeParse({ ...draft, category_id: 'Dairy' }).success).toBe(false);
  });

  it('trims the name and barcode before saving', () => {
    const parsed = NewProductSchema.parse({ ...draft, name: ' Red dhal ', barcode: ' 4792024010012 ' });
    expect(parsed.name).toBe('Red dhal');
    expect(parsed.barcode).toBe('4792024010012');
  });

  it('rejects a blank name, a price of zero or less, and an unknown unit', () => {
    expect(NewProductSchema.safeParse({ ...draft, name: '  ' }).success).toBe(false);
    expect(NewProductSchema.safeParse({ ...draft, selling_price: 0 }).success).toBe(false);
    expect(NewProductSchema.safeParse({ ...draft, selling_price: -1 }).success).toBe(false);
    expect(NewProductSchema.safeParse({ ...draft, unit: 'dozen' }).success).toBe(false);
  });

  it('only accepts prices that fit numeric(12,2)', () => {
    expect(NewProductSchema.safeParse({ ...draft, selling_price: 19.99 }).success).toBe(true);
    expect(NewProductSchema.safeParse({ ...draft, selling_price: 0.07 }).success).toBe(true);
    expect(NewProductSchema.safeParse({ ...draft, selling_price: 1.005 }).success).toBe(false);
    expect(NewProductSchema.safeParse({ ...draft, selling_price: 9999999999.99 }).success).toBe(true);
    expect(NewProductSchema.safeParse({ ...draft, selling_price: 10000000000 }).success).toBe(false);
  });
});
