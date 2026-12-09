import type { CartLine } from './cart';

export const CART_FIXTURES: CartLine[] = [
    {
        id: 'test-dhal',
        name: 'Red Dhal',
        unit: 'kg',
        quantityInput: '1',
        discountedUnitPriceRupees: 350,
    },
    {
        id: 'test-soap',
        name: 'Laundry Soap',
        unit: 'piece',
        quantityInput: '1',
        discountedUnitPriceRupees: 180,
    },
];