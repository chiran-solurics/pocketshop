
import { create } from 'zustand';

import * as stockApi from '../api/stockApi';
import type { StockProduct } from '../model/stock';

export const NOT_SIGNED_IN = 'not_signed_in';

type StockState = {
    products: StockProduct[];
    loading: boolean;
    error: string | null;
    fetchStock: (shopId: string | null) => Promise<void>;
};

export const useStockStore = create<StockState>((set) => ({
    products: [],
    loading: false,
    error: null,

    fetchStock: async (shopId) => {
        if (!shopId) {
            set({ error: NOT_SIGNED_IN, loading: false });
            return;
        }

        set({ loading: true, error: null });

        const result = await stockApi.list(shopId);

        if (result.error !== null) {
            set({ loading: false, error: result.error });
        } else {
            set({
                loading: false,
                products: result.data,
            });
        }
    },
}));
