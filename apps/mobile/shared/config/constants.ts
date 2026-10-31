export const APP_NAME = 'PocketShop';
export const CURRENCY = 'LKR';

// How often the sync engine retries while items are waiting in the outbox.
export const SYNC_INTERVAL_MS = 30_000;

export const SUPPORTED_LANGUAGES = ['en', 'si', 'ta'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
