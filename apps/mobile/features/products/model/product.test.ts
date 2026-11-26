import { isLowStock, NewProductSchema, ProductSchema, type Product } from './product';

const base: Product = {
  id: '6f1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f',
  shop_id: '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
  name: 'Anchor 400g',
  selling_price: 1150,
  unit: 'pack',
  barcode: null,
  qty: 4,
  reorder_level: 5,
};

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
    const { qty, reorder_level, ...fields } = base;
    const parsed = ProductSchema.parse({ ...fields, stock_levels: { qty, reorder_level } });
    expect(parsed).toEqual(base);
  });

  it('accepts the local seed ids, which have no version nibble', () => {
    const { qty, reorder_level, ...fields } = base;
    const reply = {
      ...fields,
      shop_id: '5b000000-0000-0000-0000-000000000001',
      stock_levels: { qty, reorder_level },
    };
    expect(ProductSchema.safeParse(reply).success).toBe(true);
  });
});

describe('NewProductSchema (FR-12)', () => {
  const draft = { shop_id: base.shop_id, name: 'Red dhal', selling_price: 380 };

  it('defaults the unit to piece and the barcode to none', () => {
    expect(NewProductSchema.parse(draft)).toEqual({ ...draft, unit: 'piece', barcode: null });
  });

  it('rejects a blank name, a price of zero or less, and an unknown unit', () => {
    expect(NewProductSchema.safeParse({ ...draft, name: '  ' }).success).toBe(false);
    expect(NewProductSchema.safeParse({ ...draft, selling_price: 0 }).success).toBe(false);
    expect(NewProductSchema.safeParse({ ...draft, selling_price: -1 }).success).toBe(false);
    expect(NewProductSchema.safeParse({ ...draft, unit: 'dozen' }).success).toBe(false);
  });
});
