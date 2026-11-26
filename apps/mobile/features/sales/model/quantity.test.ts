import { UNITS } from '@/features/products';
import { calculateLineTotalCents, isValidQuantity } from './quantity';

describe("isValidQuantity", () => {
    it.each(UNITS)(
        'applies the quantity rules for %s', (unit) => {
            const allowsDecimals = ['kg', 'g', 'litre', 'ml', 'metre'].includes(unit);
            expect(isValidQuantity('2', unit)).toBe(true);
            expect(isValidQuantity('0.125', unit)).toBe(allowsDecimals);
            expect(isValidQuantity('0.1255', unit)).toBe(false);
        },
    );

    it('only accepts whole numbers for pieces', () => {
        expect(isValidQuantity('2', 'piece')).toBe(true);
        expect(isValidQuantity('1.5', 'piece')).toBe(false);
    });
});
it('rounds a fractional quantity line total to the nearest cent', () => {
    expect(calculateLineTotalCents(0.333, 15050)).toBe(5012);
});
jest.mock('../../products/screens/ProductsListScreen', () => ({
    ProductsListScreen: () => null,
}));
jest.mock('../../products/store/productStore', () => ({
    useProductStore: jest.fn(),
}));

