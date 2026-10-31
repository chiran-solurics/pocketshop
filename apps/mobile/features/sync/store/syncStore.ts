import { create } from 'zustand';

import { watchConnection } from '../api/network';

// The single source for connection and sync state. Replay and delta pull are built in their own tickets.
type SyncState = {
  online: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  start: () => () => void;
};

export const useSyncStore = create<SyncState>((set) => ({
  online: true,
  pendingCount: 0,
  lastSyncedAt: null,
  lastError: null,
  start: () => watchConnection((online) => set({ online })),
}));
