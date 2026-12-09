import { useTranslation } from '@/shared/i18n';
import { formatLKR } from '@/shared/lib/formatters';
import { Card, Text } from '@/shared/ui';

import type { CartLine } from '../model/cart';
import {
    calculateLineTotalCents,
    isValidQuantity,
} from '../model/quantity';

import { QuantityInput } from './QuantityInput';

type CartLineRowProps = {
    line: CartLine;
    onQuantityChange: (lineId: string, value: string) => void;
};

export function CartLineRow({
    line,
    onQuantityChange,
}: CartLineRowProps) {
    const { t } = useTranslation();
    const valid = isValidQuantity(line.quantityInput, line.unit);
    const wholeNumbersOnly =
        line.unit === 'piece' ||
        line.unit === 'pack' ||
        line.unit === 'box';

    const lineTotalCents = valid
        ? calculateLineTotalCents(
            Number(line.quantityInput),
            line.discountedUnitPriceRupees,
        )
        : null;

    const quantityError = valid
        ? ''
        : t(
            wholeNumbersOnly
                ? 'sales.invalidWholeQuantity'
                : 'sales.invalidDecimalQuantity',
        );

    return (
        <Card className="mb-3 gap-3">
            <Text variant="subheading">{line.name}</Text>

            <Text variant="body">
                {t('sales.unitPrice')}: {formatLKR(line.discountedUnitPriceRupees)}
            </Text>

            <QuantityInput
                label={`${t('sales.quantity')} (${line.unit}): ${line.name}`}
                value={line.quantityInput}
                unit={line.unit}
                onChange={(value) => onQuantityChange(line.id, value)}
                error={quantityError}
            />

            {lineTotalCents !== null ? (
                <Text variant="body">
                    {t('sales.lineTotal')}: {formatLKR(lineTotalCents / 100)}
                </Text>
            ) : null}
        </Card>
    );
}