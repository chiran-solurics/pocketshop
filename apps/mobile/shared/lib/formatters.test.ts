import { formatLKR, formatQty } from './formatters';

describe('formatLKR', () => {
  it('shows rupees with two decimals and thousands separators', () => {
    expect(formatLKR(1250.5)).toBe('Rs 1,250.50');
    expect(formatLKR(0)).toBe('Rs 0.00');
  });
});

describe('formatQty', () => {
  it('drops trailing zeros and adds the unit', () => {
    expect(formatQty(2)).toBe('2');
    expect(formatQty(1.25, 'kg')).toBe('1.25 kg');
    expect(formatQty(0.5, 'l')).toBe('0.5 l');
  });
});
