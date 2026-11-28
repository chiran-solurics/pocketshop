import { UNITS, type Unit } from '@/features/products';

const DECIMAL_UNITS: readonly Unit[] = UNITS.filter(
  (unit) => unit !== 'piece' && unit !== 'pack' && unit !== 'box',
);

export function isValidQuantity(input: string, unit: Unit): boolean {
  const quantity = input.trim();

  if (!(Number(quantity) > 0)) {
    return false;
  }

  if (DECIMAL_UNITS.includes(unit)) {
    return /^\d{1,9}(?:\.\d{1,3})?$/.test(quantity);
  }

  return /^\d{1,9}$/.test(quantity);
}

export function calculateLineTotalCents(
  quantity: number,
  discountedUnitPriceRupees: number,
): number {
  const quantityInThousandths = Math.round(quantity * 1000);
  const discountedUnitPriceCents = Math.round(discountedUnitPriceRupees * 100);

  return Math.round((quantityInThousandths * discountedUnitPriceCents) / 1000);
}

