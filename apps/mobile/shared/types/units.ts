import { z } from 'zod';

// Same list as the check constraint on products.unit. Shared so any feature can use it
// without importing the products feature (and its screen).
export const UNITS = ['piece', 'pack', 'kg', 'g', 'litre', 'ml', 'metre', 'box'] as const;
export const UnitSchema = z.enum(UNITS);
export type Unit = z.infer<typeof UnitSchema>;
