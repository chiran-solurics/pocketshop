import { filterProducts, isLowStock, listCategories, NewProductSchema, ProductSchema, type Product } from './product';

const base: Product = {
  id: '6f1c2c3e-1b2a-4c3d-8e4f-5a6b7c8d9e0f',
  shop_id: '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
  name: 'Anchor 400g',
  unit: 'pkt',
  selling_price: 1150,
  stock_on_hand: 4,
  low_stock_level: 5,
  category: 'Dairy',
  barcode: '4792024011234',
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

  it('lets a form leave out category and barcode', () => {
    const { id: _id, stock_on_hand: _stock, category: _category, barcode: _barcode, ...draft } = base;
    expect(NewProductSchema.safeParse(draft).success).toBe(true);
  });
});

describe('ProductSchema', () => {
  it('reads a blank category or barcode as not set instead of failing', () => {
    const parsed = ProductSchema.parse({ ...base, category: '', barcode: '   ' });
    expect(parsed.category).toBeNull();
    expect(parsed.barcode).toBeNull();
  });
});

describe('FR-14: filterProducts', () => {
  const dhal: Product = { ...base, id: 'a', name: 'Red dhal (loose)', category: 'Grocery', barcode: null };
  const elbow: Product = { ...base, id: 'b', name: 'PVC elbow 1/2"', category: 'Hardware', barcode: '111222' };
  const loose: Product = { ...base, id: 'c', name: 'Matches', category: null, barcode: null };
  const products = [base, dhal, elbow, loose];

  it('returns everything for an empty query and no category', () => {
    expect(filterProducts(products, { query: '  ', category: null })).toHaveLength(4);
  });

  it('matches anywhere in the name, ignoring case', () => {
    expect(filterProducts(products, { query: 'DHAL', category: null })).toEqual([dhal]);
    expect(filterProducts(products, { query: 'elb', category: null })).toEqual([elbow]);
  });

  it('matches the barcode', () => {
    expect(filterProducts(products, { query: '1112', category: null })).toEqual([elbow]);
  });

  it('matches a barcode with letters, ignoring case', () => {
    const lettered: Product = { ...base, id: 'd', name: 'Hinge', barcode: 'AB-1234' };
    expect(filterProducts([...products, lettered], { query: 'ab-12', category: null })).toEqual([lettered]);
  });

  it('limits to the chosen category', () => {
    expect(filterProducts(products, { query: '', category: 'Hardware' })).toEqual([elbow]);
    expect(filterProducts(products, { query: 'dhal', category: 'Hardware' })).toEqual([]);
  });
});

describe('listCategories', () => {
  it('returns distinct categories in order and skips products without one', () => {
    const products: Product[] = [
      { ...base, category: 'Hardware' },
      { ...base, category: 'Dairy' },
      { ...base, category: 'Hardware' },
      { ...base, category: null },
    ];
    expect(listCategories(products)).toEqual(['Dairy', 'Hardware']);
  });
});
