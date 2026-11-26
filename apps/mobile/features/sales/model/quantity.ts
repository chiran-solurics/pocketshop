export function isValidQuantity(input: string, unit: string): boolean {
    const quantity = input.trim();
    const allowsDecimal =
        unit === 'kg' || unit === 'g' || unit === 'litre' || unit === 'metre';
    if (allowsDecimal) {
        return /^\d+(?:\.\d{1,3})?$/.test(quantity);
    }
    return /^\d+$/.test(quantity);


}
export function calculateLineTotalCents(
    quantity: number,
    discountedUnitPriceCents: number,
): number {
    const quantityInThousandths = Math.round(quantity * 1000);
    return Math.round((quantityInThousandths * discountedUnitPriceCents) / 1000);
}