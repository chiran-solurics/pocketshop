import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { CART_FIXTURES } from '../model/cart.fixtures';
import { useCartStore } from '../store/cartStore';

import { CounterSaleScreen } from './CounterSaleScreen';

jest.mock('@shopify/flash-list', () => ({
  FlashList:
    jest.requireActual<typeof import('react-native')>(
      'react-native',
    ).FlatList,
}));

jest.mock('@/shared/ui', () => ({
  ...jest.requireActual<typeof import('@/shared/ui')>(
    '@/shared/ui',
  ),
  Screen:
    jest.requireActual<typeof import('react-native')>(
      'react-native',
    ).View,
}));

jest.mock('@/shared/i18n', () => {
  const { sales } = jest.requireActual<{
    sales: Record<string, string>;
  }>('@/shared/i18n/locales/en.json');

  return {
    useTranslation: () => ({
      t: (key: string) =>
        sales[key.replace(/^sales\./, '')] ?? key,
    }),
  };
});

describe('FR-3: quantity changes on the sale screen', () => {
  beforeEach(() => {
    useCartStore.setState({
      lines: CART_FIXTURES.map((line) => ({ ...line })),
    });
  });

  afterEach(async () => {
    await cleanup();
    useCartStore.setState({ lines: [] });

  });

  it('updates the line and sale totals as quantity changes', async () => {
    await render(<CounterSaleScreen />);

    expect(
      screen.getByText('Sale total: Rs 530.00'),
    ).toBeTruthy();

    await fireEvent.changeText(
      screen.getByLabelText('Quantity (kg): Red Dhal'),
      '2.5',
    );

    expect(
      screen.getByText('Line total: Rs 875.00'),
    ).toBeTruthy();
    expect(
      screen.getByText('Sale total: Rs 1,055.00'),
    ).toBeTruthy();
  });

  it('rejects fractional pieces and recovers when corrected', async () => {
    await render(<CounterSaleScreen />);

    const input = screen.getByLabelText(
      'Quantity (piece): Laundry Soap',
    );

    await fireEvent.changeText(input, '1.5');

    expect(
      screen.getByText(
        'Enter a whole number greater than zero.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Correct the quantities to calculate the sale total.',
      ),
    ).toBeTruthy();
    expect(
      screen.queryByText(/^Sale total: Rs/),
    ).toBeNull();

    await fireEvent.changeText(input, '2');

    expect(
      screen.getByText('Sale total: Rs 710.00'),
    ).toBeTruthy();
  });
});