import { isValidQuantity, calculateLineTotalCents } from "./quantity";

describe("isValidQuantity", () => {
    it.each(['kg', 'g', 'litre', 'metre'])(
        'allows up to three decimal places for %s',
        (unit) => {
            expect(isValidQuantity('0.125', unit)).toBe(true);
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

