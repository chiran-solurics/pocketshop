import { getDb } from '@/shared/lib/db';
import { newId } from '@/shared/lib/ids';
import { fail, ok, type Result } from '@/shared/types';

import type { OutboxKind } from '../model/outboxItem';

// Writes work to the local outbox. The record id travels with the payload, so a
// replay after a lost reply can never save the same sale twice.
export async function enqueue(shopId: string, kind: OutboxKind, payload: object, id = newId()): Promise<Result<string>> {
  try {
    const db = await getDb(shopId);
    await db.runAsync('INSERT INTO outbox (id, kind, payload, created_at) VALUES (?, ?, ?, ?)', [
      id,
      kind,
      JSON.stringify({ ...payload, id }),
      new Date().toISOString(),
    ]);
    return ok(id);
  } catch (error) {
    return fail(error);
  }
}

export async function countPending(shopId: string): Promise<Result<number>> {
  try {
    const db = await getDb(shopId);
    const row = await db.getFirstAsync<{ n: number }>(
      "SELECT COUNT(*) AS n FROM outbox WHERE status IN ('pending', 'sending')",
    );
    return ok(row?.n ?? 0);
  } catch (error) {
    return fail(error);
  }
}
