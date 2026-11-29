import { FlashList } from '@shopify/flash-list';

import { useTranslation } from '@/shared/i18n';
import { formatLKR } from '@/shared/lib/formatters';
import { Card, Screen, Text } from '@/shared/ui';

import { CartLineRow } from '../components/CartLineRow';
import { calculateSaleTotalCents } from '../model/cart';
import { useCartStore } from '../store/cartStore';

export function CounterSaleScreen() {
  const { t } = useTranslation();
  const lines = useCartStore((state) => state.lines);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const totalCents = calculateSaleTotalCents(lines);

  return (
    <Screen>
      <Text variant="heading" className="py-4">
        {t('sales.title')}
      </Text>

      <FlashList
        data={lines}
        keyExtractor={(line) => line.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <CartLineRow
            line={item}
            onQuantityChange={updateQuantity}
          />
        )}
      />

      <Card className="my-3">
        {totalCents !== null ? (
          <Text variant="subheading">
            {t('sales.saleTotal')}: {formatLKR(totalCents / 100)}
          </Text>
        ) : (
          <Text variant="body" className="text-danger">
            {t('sales.invalidSaleTotal')}
          </Text>
        )}
      </Card>
    </Screen>
  );
}
