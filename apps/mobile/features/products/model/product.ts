import { z } from 'zod';

// Field names follow the PRD (F2 Product catalogue). Once the first migration exists,
// keep these in step with the generated types in shared/types/database.ts.
// Cost price is owner-only (AD-3) and is deliberately not part of this shape (FR-14).

// A blank category or barcode means "not set". Without this, one product saved with ""
// would make the whole list fail to parse.
const blankToNull = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? null : value);
const optionalText = z.preprocess(blankToNull, z.string().trim().min(1).nullable());
const omittableText = z.preprocess(blankToNull, z.string().trim().min(1).nullish());

export const ProductSchema = z.object({
  id: z.uuid(),
  shop_id: z.uuid(),
  name: z.string().trim().min(1),
  unit: z.string().min(1),
  selling_price: z.number().nonnegative(),
  stock_on_hand: z.number(),
  low_stock_level: z.number().nonnegative().nullable(),
  category: optionalText,
  barcode: optionalText,
});

export type Product = z.infer<typeof ProductSchema>;

// A new product form may leave out the optional fields entirely.
export const NewProductSchema = ProductSchema.omit({ id: true, stock_on_hand: true }).extend({
  category: omittableText,
  barcode: omittableText,
});
export type NewProduct = z.infer<typeof NewProductSchema>;

export function isLowStock(product: Product): boolean {
  return product.low_stock_level !== null && product.stock_on_hand <= product.low_stock_level;
}

export type ProductFilter = {
  query: string;
  category: string | null;
};

// FR-14: search matches anywhere in the name, or the barcode, as the user types.
export function filterProducts(products: Product[], { query, category }: ProductFilter): Product[] {
  const needle = query.trim().toLowerCase();
  return products.filter((product) => {
    if (category !== null && product.category !== category) return false;
    if (needle === '') return true;
    return (
      product.name.toLowerCase().includes(needle) ||
      (product.barcode !== null && product.barcode.toLowerCase().includes(needle))
    );
  });
}

// Distinct categories in alphabetical order, for the category filter.
export function listCategories(products: Product[]): string[] {
  const categories = new Set<string>();
  for (const product of products) {
    if (product.category !== null) categories.add(product.category);
  }
  return [...categories].sort((a, b) => a.localeCompare(b));
}
