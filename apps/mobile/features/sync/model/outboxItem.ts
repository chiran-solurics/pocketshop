import { z } from 'zod';

export const OutboxKindSchema = z.enum(['sale', 'quick_credit', 'credit_payment', 'customer']);
export type OutboxKind = z.infer<typeof OutboxKindSchema>;

export const OutboxStatusSchema = z.enum(['pending', 'sending', 'done', 'needs_attention']);
export type OutboxStatus = z.infer<typeof OutboxStatusSchema>;
