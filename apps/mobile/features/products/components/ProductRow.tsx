import { View } from 'react-native';

import { useTranslation } from '@/shared/i18n';
import { formatLKR, formatQty } from '@/shared/lib/formatters';
import { Badge, Card, Text } from '@/shared/ui';

import { isLowStock, type Product } from '../model/product';

export function ProductRow({ product }: { product: Product }) {
  const { t } = useTranslation();
  return (
    <Card className="mb-2 flex-row items-center justify-between">
      <View className="flex-1 gap-1">
        <Text variant="subheading">{product.name}</Text>
        <Text variant="caption">{formatQty(product.qty, t(`products.units.${product.unit}`))}</Text>
        {isLowStock(product) ? <Badge label={t('products.lowStock')} variant="amber" /> : null}
      </View>
      <Text className="font-semibold">{formatLKR(product.selling_price)}</Text>
    </Card>
  );
}
