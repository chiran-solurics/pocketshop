import { z } from 'zod';

import { normalizeForSearch } from '@/shared/lib/search';
import { UnitSchema, type Unit } from '@/shared/types';

// Field names follow the PRD (F2, FR-12) and the columns of products and stock_levels.
// Cost price lives in the owner-only product_costs table and is not part of Product.

// Agreed 26 Nov: kg, g, litre, ml and metre take up to 3 decimals; piece, pack and box
// take whole numbers only. Shared with sales, which imports it from the products index.
export const DECIMAL_UNITS: readonly Unit[] = ['kg', 'g', 'litre', 'ml', 'metre'];
export const allowsDecimals = (unit: Unit) => DECIMAL_UNITS.includes(unit);

// Largest values numeric(12,2) and numeric(12,3) can hold.
const MAX_MONEY = 9999999999.99;
const MAX_QTY = 999999999.999;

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
// The whole-number rule for piece, pack and box lives in parseProductForm, because Zod
// skips an object's refinements while any field has an error.
export const NewProductSchema = z.object({
  shop_id: z.guid(),
  name: z.string().trim().min(1).max(120),
  selling_price: z.number().positive().multipleOf(0.01).max(MAX_MONEY),
  unit: UnitSchema.default('piece'),
  barcode: z.preprocess(blankToNull, z.string().trim().min(1).nullable()),
  category_id: z.guid().nullable().default(null),
  // Saved to product_costs (owner-only) and stock_levels by create_product.
  cost_price: z.number().nonnegative().multipleOf(0.01).max(MAX_MONEY).nullable().default(null),
  reorder_level: z.number().nonnegative().multipleOf(0.001).max(MAX_QTY).nullable().default(null),
});
export type NewProduct = z.output<typeof NewProductSchema>;

// What the Add product form holds: text exactly as typed, plus the chosen unit and category.
export type ProductForm = {
  name: string;
  selling_price: string;
  cost_price: string;
  unit: Unit;
  barcode: string;
  category_id: string | null;
  reorder_level: string;
};

export type ProductFormField = keyof ProductForm;
export type ProductFormErrors = Partial<Record<ProductFormField, true>>;

export const EMPTY_PRODUCT_FORM: ProductForm = {
  name: '',
  selling_price: '',
  cost_price: '',
  unit: 'piece',
  barcode: '',
  category_id: null,
  reorder_level: '',
};

// At least one digit; digits with optional correctly placed thousands commas, and at most
// one decimal point. ".5" and "250." are allowed because people type them on a decimal pad.
const NUMBER_TEXT = /^(?=.*\d)(\d+|\d{1,3}(,\d{3})+)?(\.\d*)?$/;

// A blank number field is "not set" (null). Anything that is not a plain number, such as
// "1e3", "0x10", "1,2,3" or a lone ".", becomes NaN so validation rejects it.
function toNumberOrNull(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  return NUMBER_TEXT.test(trimmed) ? Number(trimmed.replace(/,/g, '')) : Number.NaN;
}

const FORM_FIELDS = new Set<string>(Object.keys(EMPTY_PRODUCT_FORM));

// FR-12: turns the form into a NewProduct, or reports which fields are wrong.
export function parseProductForm(
  shopId: string,
  form: ProductForm,
): { data: NewProduct; errors: null } | { data: null; errors: ProductFormErrors } {
  const reorderLevel = toNumberOrNull(form.reorder_level);
  const parsed = NewProductSchema.safeParse({
    shop_id: shopId,
    name: form.name,
    selling_price: toNumberOrNull(form.selling_price),
    cost_price: toNumberOrNull(form.cost_price),
    unit: form.unit,
    barcode: form.barcode,
    category_id: form.category_id,
    reorder_level: reorderLevel,
  });
  // Checked here, not in the schema, so it shows together with any other field errors.
  const needsWholeNumber =
    reorderLevel !== null &&
    Number.isFinite(reorderLevel) &&
    !allowsDecimals(form.unit) &&
    !Number.isInteger(reorderLevel);
  if (parsed.success && !needsWholeNumber) return { data: parsed.data, errors: null };
  const errors: ProductFormErrors = needsWholeNumber ? { reorder_level: true } : {};
  if (parsed.success) return { data: null, errors };
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && FORM_FIELDS.has(field)) errors[field as ProductFormField] = true;
  }
  return { data: null, errors };
}

export function isLowStock(product: Pick<Product, 'qty' | 'reorder_level'>): boolean {
  return product.reorder_level !== null && product.qty <= product.reorder_level;
}

export type ProductFilter = {
  query: string;
  category: string | null;
};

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
