import { z } from 'zod';

// Field names follow the PRD (F2 Product catalogue). Once the first migration exists,
// keep these in step with the generated types in shared/types/database.ts.
export const ProductSchema = z.object({
  id: z.uuid(),
  shop_id: z.uuid(),
  name: z.string().trim().min(1),
  unit: z.string().min(1),
  selling_price: z.number().nonnegative(),
  stock_on_hand: z.number(),
  low_stock_level: z.number().nonnegative().nullable(),
});

export type Product = z.infer<typeof ProductSchema>;

export const NewProductSchema = ProductSchema.omit({ id: true, stock_on_hand: true });
export type NewProduct = z.infer<typeof NewProductSchema>;

export function isLowStock(product: Product): boolean {
  return product.low_stock_level !== null && product.stock_on_hand <= product.low_stock_level;
}
