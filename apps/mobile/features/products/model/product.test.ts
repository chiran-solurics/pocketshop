import { isLowStock, NewProductSchema, type Product } from './product';

const base: Product = {
  id: '6f1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f',
  shop_id: '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
  name: 'Anchor 400g',
  unit: 'pkt',
  selling_price: 1150,
  stock_on_hand: 4,
  low_stock_level: 5,
};

describe('isLowStock', () => {
  it('is true at or below the low-stock level', () => {
    expect(isLowStock(base)).toBe(true);
    expect(isLowStock({ ...base, stock_on_hand: 5 })).toBe(true);
  });

  it('is false above the level or when no level is set', () => {
    expect(isLowStock({ ...base, stock_on_hand: 6 })).toBe(false);
    expect(isLowStock({ ...base, low_stock_level: null })).toBe(false);
  });
});

describe('NewProductSchema', () => {
  it('rejects a blank name and a negative price', () => {
    const { id: _id, stock_on_hand: _stock, ...draft } = base;
    expect(NewProductSchema.safeParse(draft).success).toBe(true);
    expect(NewProductSchema.safeParse({ ...draft, name: '  ' }).success).toBe(false);
    expect(NewProductSchema.safeParse({ ...draft, selling_price: -1 }).success).toBe(false);
  });
});
