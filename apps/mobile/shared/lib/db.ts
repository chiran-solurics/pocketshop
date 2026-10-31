import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

// The ONLY local SQLite handle. Only feature api/ files may import this.
// One database per signed-in shop. The web build is online-only and has no local database.

type Migration = { version: number; sql: string };

// Append new migrations at the end. Never edit one that has shipped.
const migrations: Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS outbox (
        id TEXT PRIMARY KEY NOT NULL,
        kind TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        next_try_at TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        last_error TEXT
      );
      CREATE INDEX IF NOT EXISTS outbox_status_idx ON outbox (status, created_at);
    `,
  },
];

let openShopId: string | null = null;
let db: SQLite.SQLiteDatabase | null = null;

export const isLocalDbSupported = Platform.OS !== 'web';

export async function getDb(shopId: string): Promise<SQLite.SQLiteDatabase> {
  if (!isLocalDbSupported) {
    throw new Error('The local database is not available on web.');
  }
  if (db && openShopId === shopId) return db;
  if (db) await db.closeAsync();

  db = await SQLite.openDatabaseAsync(`shop_${shopId}.db`);
  openShopId = shopId;
  await migrate(db);
  return db;
}

async function migrate(database: SQLite.SQLiteDatabase) {
  await database.execAsync('PRAGMA journal_mode = WAL;');
  const row = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const current = row?.user_version ?? 0;
  for (const migration of migrations) {
    if (migration.version > current) {
      await database.withTransactionAsync(async () => {
        await database.execAsync(migration.sql);
        await database.execAsync(`PRAGMA user_version = ${migration.version};`);
      });
    }
  }
}
