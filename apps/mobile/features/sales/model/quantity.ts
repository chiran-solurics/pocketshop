import type { Unit } from '@/features/products';
export function isValidQuantity(input: string, unit: Unit): boolean {
    const quantity = input.trim();

    if (unit === 'piece' || unit === 'pack' || unit === 'box') {

        return /^\d+$/.test(quantity);
    }
    return /^\d+(?:\.\d{1,3})?$/.test(quantity);


}
export function calculateLineTotalCents(
    quantity: number,
    discountedUnitPriceCents: number,
): number {
    const quantityInThousandths = Math.round(quantity * 1000);
    return Math.round((quantityInThousandths * discountedUnitPriceCents) / 1000);
}


