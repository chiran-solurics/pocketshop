import type { Unit } from '@/shared/types';

import {
  allowsDecimals,
  EMPTY_PRODUCT_FORM,
  filterProducts,
  isLowStock,
  listCategories,
  NewProductSchema,
  parseProductForm,
  parseProducts,
  ProductSchema,
  type Product,
} from './product';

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
  it('reads a product with no category column as having no category', () => {
    const { categories: _categories, ...withoutCategory } = row();
    expect(ProductSchema.parse(withoutCategory).category).toBeNull();
  });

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
    expect(NewProductSchema.parse(draft)).toEqual({
      ...draft,
      unit: 'piece',
      barcode: null,
      category_id: null,
      cost_price: null,
      reorder_level: null,
    });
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

describe('FR-14: filterProducts', () => {
  const dhal: Product = { ...base, id: 'a', name: 'Red dhal (loose)', category: 'Grocery' };
  const elbow: Product = { ...base, id: 'b', name: 'PVC elbow 1/2"', category: 'Hardware', barcode: '111222' };
  const hinge: Product = { ...base, id: 'c', name: 'Hinge', category: 'Hardware', barcode: 'AB-1234' };
  const products = [base, dhal, elbow, hinge];

  it('returns everything for an empty query and no category', () => {
    expect(filterProducts(products, { query: '  ', category: null })).toHaveLength(4);
  });

  it('matches anywhere in the name, ignoring case', () => {
    expect(filterProducts(products, { query: 'DHAL', category: null })).toEqual([dhal]);
    expect(filterProducts(products, { query: 'elb', category: null })).toEqual([elbow]);
  });

  it('matches the barcode, ignoring case', () => {
    expect(filterProducts(products, { query: '1112', category: null })).toEqual([elbow]);
    expect(filterProducts(products, { query: 'ab-12', category: null })).toEqual([hinge]);
  });

  it('limits to the chosen category', () => {
    expect(filterProducts(products, { query: '', category: 'Hardware' })).toEqual([elbow, hinge]);
    expect(filterProducts(products, { query: 'dhal', category: 'Hardware' })).toEqual([]);
  });

  it('collapses repeated spaces in the query', () => {
    expect(filterProducts(products, { query: 'red  dhal', category: null })).toEqual([dhal]);
  });

  // "ශ්‍රී" is ශ + ් + zero-width joiner + ර + ී. Escapes keep the joiner visible here.
  const SRI_WITH_JOINER = '\u0DC1\u0DCA\u200D\u0DBB\u0DD3';
  const SRI_WITHOUT_JOINER = '\u0DC1\u0DCA\u0DBB\u0DD3';

  it('matches a Sinhala name saved with the zero-width joiner from a query typed without it', () => {
    const tea: Product = { ...base, id: 'si', name: `${SRI_WITH_JOINER} ලංකා තේ` };
    expect(filterProducts([...products, tea], { query: SRI_WITHOUT_JOINER, category: null })).toEqual([tea]);
    expect(filterProducts([...products, tea], { query: SRI_WITH_JOINER, category: null })).toEqual([tea]);
  });

  it('matches a Tamil name', () => {
    const oil: Product = { ...base, id: 'ta', name: 'தேங்காய் எண்ணெய்' };
    expect(filterProducts([...products, oil], { query: 'எண்ணெய்', category: null })).toEqual([oil]);
    expect(filterProducts([...products, oil], { query: 'தேங்காய்', category: null })).toEqual([oil]);
  });
});

describe('listCategories', () => {
  it('returns distinct categories in order and skips missing or blank ones', () => {
    const products: Product[] = [
      { ...base, category: 'Hardware' },
      { ...base, category: 'Dairy' },
      { ...base, category: 'Hardware' },
      { ...base, category: null },
      { ...base, category: '  ' },
    ];
    expect(listCategories(products)).toEqual(['Dairy', 'Hardware']);
  });
});

describe('FR-12: parseProductForm', () => {
  const shopId = base.shop_id;
  const filled = { ...EMPTY_PRODUCT_FORM, name: 'Red dhal', selling_price: '380' };

  it('needs only a name and a selling price, and defaults the unit to piece', () => {
    const { data, errors } = parseProductForm(shopId, filled);
    expect(errors).toBeNull();
    expect(data).toEqual({
      shop_id: shopId,
      name: 'Red dhal',
      selling_price: 380,
      unit: 'piece',
      barcode: null,
      category_id: null,
      cost_price: null,
      reorder_level: null,
    });
  });

  it('fails when the name or selling price is missing', () => {
    expect(parseProductForm(shopId, EMPTY_PRODUCT_FORM).errors).toEqual({ name: true, selling_price: true });
    expect(parseProductForm(shopId, { ...filled, name: '   ' }).errors).toEqual({ name: true });
  });

  it('fails when the selling price is not greater than zero or not a number', () => {
    expect(parseProductForm(shopId, { ...filled, selling_price: '0' }).errors).toEqual({ selling_price: true });
    expect(parseProductForm(shopId, { ...filled, selling_price: '-5' }).errors).toEqual({ selling_price: true });
    expect(parseProductForm(shopId, { ...filled, selling_price: 'abc' }).errors).toEqual({ selling_price: true });
  });

  it('reads the optional numbers, allowing thousands separators', () => {
    const { data } = parseProductForm(shopId, {
      ...filled,
      selling_price: '1,250.50',
      cost_price: '1,100',
      reorder_level: '2.5',
      unit: 'kg',
      barcode: ' 4792024010012 ',
    });
    expect(data).toMatchObject({
      selling_price: 1250.5,
      cost_price: 1100,
      reorder_level: 2.5,
      unit: 'kg',
      barcode: '4792024010012',
    });
  });

  it('allows a cost price of zero but rejects a negative cost or reorder level', () => {
    expect(parseProductForm(shopId, { ...filled, cost_price: '0' }).errors).toBeNull();
    expect(parseProductForm(shopId, { ...filled, cost_price: '-1', reorder_level: '-1' }).errors).toEqual({
      cost_price: true,
      reorder_level: true,
    });
  });

  it('rejects number text that is not a plain price', () => {
    expect(parseProductForm(shopId, { ...filled, selling_price: '1e3' }).errors).toEqual({ selling_price: true });
    expect(parseProductForm(shopId, { ...filled, selling_price: '1,2,3' }).errors).toEqual({ selling_price: true });
    expect(parseProductForm(shopId, { ...filled, selling_price: '0x10' }).errors).toEqual({ selling_price: true });
  });

  it('needs a whole-number reorder level for piece, pack and box, but allows decimals for kg', () => {
    expect(parseProductForm(shopId, { ...filled, unit: 'piece', reorder_level: '2.5' }).errors).toEqual({
      reorder_level: true,
    });
    expect(parseProductForm(shopId, { ...filled, unit: 'box', reorder_level: '3' }).errors).toBeNull();
    expect(parseProductForm(shopId, { ...filled, unit: 'kg', reorder_level: '2.5' }).errors).toBeNull();
  });

  it('shows the whole-number error together with other field errors', () => {
    expect(
      parseProductForm(shopId, { ...filled, selling_price: '', unit: 'piece', reorder_level: '2.5' }).errors,
    ).toEqual({ selling_price: true, reorder_level: true });
  });

  it('accepts numbers typed with a leading or trailing decimal point, but not a lone point', () => {
    expect(parseProductForm(shopId, { ...filled, selling_price: '.5' }).data?.selling_price).toBe(0.5);
    expect(parseProductForm(shopId, { ...filled, selling_price: '250.' }).data?.selling_price).toBe(250);
    expect(parseProductForm(shopId, { ...filled, selling_price: '.' }).errors).toEqual({ selling_price: true });
  });
});

describe('allowsDecimals', () => {
  it('is true for weight, volume and length units only', () => {
    const decimal: Unit[] = ['kg', 'g', 'litre', 'ml', 'metre'];
    const whole: Unit[] = ['piece', 'pack', 'box'];
    expect(decimal.every(allowsDecimals)).toBe(true);
    expect(whole.some(allowsDecimals)).toBe(false);
  });
});
