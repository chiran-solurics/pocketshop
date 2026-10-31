import * as Crypto from 'expo-crypto';

// Client-made record ids (UUID v4). A retried sale keeps its id, so it is never saved twice.
export function newId(): string {
  return Crypto.randomUUID();
}
