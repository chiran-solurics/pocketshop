import { calculateSaleTotalCents } from './cart';
import { CART_FIXTURES } from './cart.fixtures';

describe('FR-3: sale totals', () => {
    it('adds all line totals in cents', () => {
        expect(calculateSaleTotalCents(CART_FIXTURES)).toBe(53000);
    });

    it('recalculates after a decimal quantity changes', () => {
        const lines = CART_FIXTURES.map((line) =>
            line.id === 'test-dhal'
                ? { ...line, quantityInput: '2.5' }
                : line,
        );

        expect(calculateSaleTotalCents(lines)).toBe(105500);
    });

    it('rejects a fractional quantity for a piece product', () => {
        const lines = CART_FIXTURES.map((line) =>
            line.id === 'test-soap'
                ? { ...line, quantityInput: '1.5' }
                : line,
        );

        expect(calculateSaleTotalCents(lines)).toBeNull();
    });

    it('does not show a total while a quantity is empty', () => {
        const lines = CART_FIXTURES.map((line) =>
            line.id === 'test-dhal'
                ? { ...line, quantityInput: '' }
                : line,
        );

        expect(calculateSaleTotalCents(lines)).toBeNull();
    });

    it('returns zero for an empty cart', () => {
        expect(calculateSaleTotalCents([])).toBe(0);
    });
});