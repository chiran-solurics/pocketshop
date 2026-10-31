import { Screen, Text } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

// Placeholder until this feature's first ticket is picked up.
export function CounterSaleScreen() {
  const { t } = useTranslation();
  return (
    <Screen className="items-center justify-center">
      <Text variant="caption">{t('comingSoon')}</Text>
    </Screen>
  );
}
