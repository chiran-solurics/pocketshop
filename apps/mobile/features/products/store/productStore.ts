import { create } from 'zustand';

import * as categoryApi from '../api/categoryApi';
import * as productApi from '../api/productApi';
import type { Category } from '../model/category';
import type { NewProduct, Product } from '../model/product';

// Error codes the screen turns into translated text.
export const NOT_SIGNED_IN = 'not_signed_in';
export const BARCODE_TAKEN = productApi.BARCODE_TAKEN;
export const NOT_OWNER = productApi.NOT_OWNER;

type ProductState = {
  products: Product[];
  loading: boolean;
  error: string | null;
  fetchProducts: (shopId: string | null) => Promise<void>;

  categories: Category[];
  fetchCategories: (shopId: string | null) => Promise<void>;

  saving: boolean;
  saveError: string | null;
  // Name of the product that already uses the barcode, when saveError is BARCODE_TAKEN.
  barcodeTakenBy: string | null;
  clearSaveError: () => void;
  // Resolves true when the product was saved. productId is made once per form, so
  // saving the same form again after a lost reply never creates a duplicate.
  createProduct: (shopId: string | null, productId: string, draft: NewProduct) => Promise<boolean>;
};

export const useProductStore = create<ProductState>((set, get) => ({
  products: [],
  loading: false,
  error: null,
  fetchProducts: async (shopId) => {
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

  categories: [],
  fetchCategories: async (shopId) => {
    if (!shopId) return;
    const result = await categoryApi.list(shopId);
    // The category picker is optional, so a failed load just shows no categories.
    if (result.error === null) set({ categories: result.data });
  },

  saving: false,
  saveError: null,
  barcodeTakenBy: null,
  clearSaveError: () => set({ saveError: null, barcodeTakenBy: null }),
  createProduct: async (shopId, productId, draft) => {
    if (!shopId) {
      set({ saveError: NOT_SIGNED_IN, barcodeTakenBy: null });
      return false;
    }
    set({ saving: true, saveError: null, barcodeTakenBy: null });

    // FR-12: name the product that already has this barcode, before trying to save.
    if (draft.barcode !== null) {
      const taken = await productApi.findNameByBarcode(shopId, draft.barcode, productId);
      if (taken.error === null && taken.data !== null) {
        set({ saving: false, saveError: BARCODE_TAKEN, barcodeTakenBy: taken.data });
        return false;
      }
    }

    const result = await productApi.create(shopId, productId, draft);
    if (result.error !== null) {
      // Another phone may have used the barcode in the meantime: look the name up again.
      let takenBy: string | null = null;
      if (result.error === BARCODE_TAKEN && draft.barcode !== null) {
        const taken = await productApi.findNameByBarcode(shopId, draft.barcode, productId);
        takenBy = taken.data ?? null;
      }
      set({ saving: false, saveError: result.error, barcodeTakenBy: takenBy });
      return false;
    }

    set({ saving: false });
    void get().fetchProducts(shopId);
    return true;
  },
}));
