
import { View } from 'react-native';

import { formatQty } from '@/shared/lib/formatters';
import { Badge, Card, Text } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

import {
    getStockStatus,
    type StockProduct,
} from '../model/stock';

type StockRowProps = {
    product: StockProduct;
};

export function StockRow({ product }: StockRowProps) {
    const { t } = useTranslation();

    const status = getStockStatus(product.qty);

    const statusLabel =
        status === 'negative'
            ? t('stock.negative')
            : status === 'outOfStock'
                ? t('stock.outOfStock')
                : t('stock.inStock');

    const statusVariant =
        status === 'negative'
            ? 'red'
            : status === 'outOfStock'
                ? 'amber'
                : 'green';

    return (
        <Card className="mb-3 border border-gray-200">
            <View className="flex-row items-center justify-between">
                <Text className="font-semibold">
                    {product.name}
                </Text>

                <Badge
                    label={statusLabel}
                    variant={statusVariant}
                />
            </View>

            <Text variant="caption" className="mt-2">
                {t('stock.available', {
                    qty: formatQty(product.qty),
                    unit: product.unit,
                })}
            </Text>
        </Card>
    );
}
