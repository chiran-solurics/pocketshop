import { UNITS } from '@/features/products';
import { calculateLineTotalCents, isValidQuantity } from './quantity';

jest.mock('../../products/screens/ProductsListScreen', () => ({
  ProductsListScreen: () => null,
}));

jest.mock('../../products/store/productStore', () => ({
  useProductStore: jest.fn(),
}));

describe('isValidQuantity', () => {
  it.each(UNITS)('applies the quantity rules for %s', (unit) => {
    const allowsDecimals = ['kg', 'g', 'litre', 'ml', 'metre'].includes(unit);

    expect(isValidQuantity('2', unit)).toBe(true);
    expect(isValidQuantity('0.125', unit)).toBe(allowsDecimals);
    expect(isValidQuantity('0.1255', unit)).toBe(false);
    expect(isValidQuantity('999999999', unit)).toBe(true);
    expect(isValidQuantity('1000000000', unit)).toBe(false);
  });

  it('only accepts whole numbers for pieces', () => {
    expect(isValidQuantity('2', 'piece')).toBe(true);
    expect(isValidQuantity('1.5', 'piece')).toBe(false);
  });

  it('rejects zero pieces', () => {
    expect(isValidQuantity('0', 'piece')).toBe(false);
  });

  it('rejects zero kilograms written with three decimal places', () => {
    expect(isValidQuantity('0.000', 'kg')).toBe(false);
  });
});
describe('calculateLineTotalCents', () => {
  it('returns zero cents for a zero quantity', () => {
    expect(calculateLineTotalCents(0, 150.5)).toBe(0);
  });

  it('calculates the total for a whole quantity', () => {
    expect(calculateLineTotalCents(2, 150.5)).toBe(30100);
  });

  it('rounds a fractional quantity line total to the nearest cent', () => {
    expect(calculateLineTotalCents(0.333, 150.5)).toBe(5012);
  });

  it('rounds a half cent up', () => {
    expect(calculateLineTotalCents(0.1, 1.15)).toBe(12);
  });
});
