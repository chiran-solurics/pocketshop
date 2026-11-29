import type { Unit } from '@/shared/types';

import {
    calculateLineTotalCents,
    isValidQuantity,
} from './quantity';

export type CartLine = {
    id: string;
    name: string;
    unit: Unit;
    quantityInput: string;
    discountedUnitPriceRupees: number;
};

export function calculateSaleTotalCents(
    lines: readonly CartLine[],
): number | null {
    let totalCents = 0;

    for (const line of lines) {
        if (!isValidQuantity(line.quantityInput, line.unit)) {
            return null;
        }

        totalCents += calculateLineTotalCents(
            Number(line.quantityInput),
            line.discountedUnitPriceRupees,
        );
    }

    return totalCents;
}