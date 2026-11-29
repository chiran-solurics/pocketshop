import { create } from 'zustand';

import type { CartLine } from '../model/cart';

type CartState = {
    lines: CartLine[];
    setLines: (lines: CartLine[]) => void;
    updateQuantity: (lineId: string, quantityInput: string) => void;
};

export const useCartStore = create<CartState>((set) => ({
    lines: [],

    setLines: (lines) => set({ lines }),

    updateQuantity: (lineId, quantityInput) =>
        set((state) => ({
            lines: state.lines.map((line) =>
                line.id === lineId
                    ? { ...line, quantityInput }
                    : line,
            ),
        })),
}));