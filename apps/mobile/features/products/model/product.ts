import { z } from 'zod';

// Field names follow the PRD (F2, FR-12) and the columns of products and stock_levels.
// Cost price lives in the owner-only product_costs table and is not part of Product.
export const UNITS = ['piece', 'pack', 'kg', 'g', 'litre', 'ml', 'metre', 'box'] as const;
export const UnitSchema = z.enum(UNITS);
export type Unit = z.infer<typeof UnitSchema>;

// z.guid, not z.uuid: Postgres already guarantees the format, and z.uuid rejects ids
// such as the local seed's that do not carry a version nibble.
const ProductFieldsSchema = z.object({
  id: z.guid(),
  shop_id: z.guid(),
  name: z.string().trim().min(1).max(120),
  selling_price: z.number().positive(),
  unit: UnitSchema,
  barcode: z.string().trim().min(1).nullable(),
});

// The list reply embeds the product's stock_levels row; it is flattened here so screens
// read product.qty and product.reorder_level.
export const ProductSchema = ProductFieldsSchema.extend({
  stock_levels: z.object({
    qty: z.number(),
    reorder_level: z.number().nonnegative().nullable(),
  }),
}).transform(({ stock_levels, ...product }) => ({ ...product, ...stock_levels }));

export type Product = z.output<typeof ProductSchema>;

export const NewProductSchema = ProductFieldsSchema.omit({ id: true }).extend({
  unit: UnitSchema.default('piece'),
  barcode: z.string().trim().min(1).nullable().default(null),
});
export type NewProduct = z.infer<typeof NewProductSchema>;

export function isLowStock(product: Pick<Product, 'qty' | 'reorder_level'>): boolean {
  return product.reorder_level !== null && product.qty <= product.reorder_level;
}
