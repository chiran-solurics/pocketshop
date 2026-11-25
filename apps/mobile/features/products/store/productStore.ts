import { create } from 'zustand';

import * as productApi from '../api/productApi';
import type { Product } from '../model/product';
import { FAKE_PRODUCTS } from './fakeProducts';

// Error codes the screen turns into translated text.
export const NOT_SIGNED_IN = 'not_signed_in';

// Sample data until the products table is merged; sign-in is not built yet either, so
// this also skips the shopId check. Set to false (and delete fakeProducts.ts) to use the api.
const USE_FAKE_DATA = __DEV__ ? true : false;

type ProductState = {
  products: Product[];
  loading: boolean;
  error: string | null;
  fetchProducts: (shopId: string | null) => Promise<void>;
};

export const useProductStore = create<ProductState>((set) => ({
  products: [],
  loading: false,
  error: null,
  fetchProducts: async (shopId) => {
    if (USE_FAKE_DATA) {
      set({ loading: false, error: null, products: FAKE_PRODUCTS });
      return;
    }
    if (!shopId) {
      set({ error: NOT_SIGNED_IN, loading: false });
      return;
    }
    set({ loading: true, error: null });
    const result = await productApi.list(shopId);
    if (result.error !== null) {
      set({ loading: false, error: result.error });
    } else {
      set({ loading: false, products: result.data });
    }
  },
}));
