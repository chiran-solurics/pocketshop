import { z } from 'zod';

// Field names follow the PRD (F2, FR-12) and the columns of products and stock_levels.
// Cost price lives in the owner-only product_costs table and is not part of Product.
export const UNITS = ['piece', 'pack', 'kg', 'g', 'litre', 'ml', 'metre', 'box'] as const;
export const UnitSchema = z.enum(UNITS);
export type Unit = z.infer<typeof UnitSchema>;

// Largest value numeric(12,2) can hold.
const MAX_MONEY = 9999999999.99;

// Reads: only what the database checks guarantee, so a row the database accepted is
// never rejected here. No trimming or length rules: Postgres trim() strips spaces only,
// so a name such as "\tTea" is valid in the database and must load as stored.
// z.guid, not z.uuid: z.uuid rejects ids such as the local seed's that have no version nibble.
export const ProductSchema = z
  .object({
    id: z.guid(),
    shop_id: z.guid(),
    name: z.string(),
    selling_price: z.number().positive(),
    unit: UnitSchema,
    barcode: z.string().nullable(),
    // The embedded category row; null when the product has no category.
    categories: z
      .object({ name: z.string(), archived_at: z.string().nullable() })
      .nullable()
      .default(null),
    stock_levels: z.object({
      qty: z.number(),
      reorder_level: z.number().nonnegative().nullable(),
    }),
  })
  // Flattened so screens read product.category, product.qty and product.reorder_level.
  // An archived category reads as none, so it never shows up as a filter.
  .transform(({ categories, stock_levels, ...product }) => ({
    ...product,
    category: categories !== null && categories.archived_at === null ? categories.name : null,
    ...stock_levels,
  }));

export type Product = z.output<typeof ProductSchema>;

// Parses each row on its own, so one bad row (or a missing stock_levels embed) is
// skipped instead of hiding the whole catalogue.
export function parseProducts(rows: readonly unknown[]): { products: Product[]; skipped: number } {
  const products: Product[] = [];
  for (const row of rows) {
    const parsed = ProductSchema.safeParse(row);
    if (parsed.success) products.push(parsed.data);
  }
  return { products, skipped: rows.length - products.length };
}

// A blank form field means "no barcode".
const blankToNull = (value: unknown) =>
  value === undefined || (typeof value === 'string' && value.trim() === '') ? null : value;

// Writes: strict, matching FR-12 and the column types, and trimmed before saving.
export const NewProductSchema = z.object({
  shop_id: z.guid(),
  name: z.string().trim().min(1).max(120),
  selling_price: z.number().positive().multipleOf(0.01).max(MAX_MONEY),
  unit: UnitSchema.default('piece'),
  barcode: z.preprocess(blankToNull, z.string().trim().min(1).nullable()),
  category_id: z.guid().nullable().default(null),
});
export type NewProduct = z.output<typeof NewProductSchema>;

export function isLowStock(product: Pick<Product, 'qty' | 'reorder_level'>): boolean {
  return product.reorder_level !== null && product.qty <= product.reorder_level;
}

export type ProductFilter = {
  query: string;
  category: string | null;
};

// Text for search only, never for display or saving. Sinhala conjuncts (ශ්‍රී, yansaya,
// rakaransaya) are written with a zero-width joiner that some keyboards and CSV files
// leave out, so zero-width characters are dropped. Spaces are collapsed and case ignored.
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[​-‍﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// FR-14: search matches anywhere in the name, or the barcode, ignoring case, as the user types.
export function filterProducts(products: Product[], { query, category }: ProductFilter): Product[] {
  const needle = normalizeForSearch(query);
  return products.filter((product) => {
    if (category !== null && product.category !== category) return false;
    if (needle === '') return true;
    return (
      normalizeForSearch(product.name).includes(needle) ||
      (product.barcode !== null && normalizeForSearch(product.barcode).includes(needle))
    );
  });
}

// Distinct categories in alphabetical order, for the category filter. Blank ones are skipped.
export function listCategories(products: Product[]): string[] {
  const categories = new Set<string>();
  for (const product of products) {
    if (product.category !== null && product.category.trim() !== '') categories.add(product.category);
  }
  return [...categories].sort((a, b) => a.localeCompare(b));
}
