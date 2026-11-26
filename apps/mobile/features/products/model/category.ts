import { z } from 'zod';

// A live category of the shop (FR-12, FR-14). Matches the database checks only, like
// ProductSchema, so a row the database accepted is never rejected here.
export const CategorySchema = z.object({
  id: z.guid(),
  shop_id: z.guid(),
  name: z.string(),
});

export type Category = z.infer<typeof CategorySchema>;

// Parses each row on its own, so one bad row is skipped instead of hiding every category.
export function parseCategories(rows: readonly unknown[]): { categories: Category[]; skipped: number } {
  const categories: Category[] = [];
  for (const row of rows) {
    const parsed = CategorySchema.safeParse(row);
    if (parsed.success) categories.push(parsed.data);
  }
  return { categories, skipped: rows.length - categories.length };
}
