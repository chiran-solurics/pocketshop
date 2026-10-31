import { create } from 'zustand';

// Holds the signed-in user's shop. Sign-in itself is built in its own ticket;
// until then shopId stays null and data screens show the not-signed-in state.
type AuthState = {
  shopId: string | null;
  setShopId: (shopId: string | null) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  shopId: null,
  setShopId: (shopId) => set({ shopId }),
}));
