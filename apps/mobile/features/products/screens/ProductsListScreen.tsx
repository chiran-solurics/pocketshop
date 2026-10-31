import { FlashList } from '@shopify/flash-list';
import { useEffect } from 'react';

import { useAuthStore } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { EmptyState, ErrorState, LoadingState, Screen, Text } from '@/shared/ui';

import { ProductRow } from '../components/ProductRow';
import { NOT_SIGNED_IN, useProductStore } from '../store/productStore';

// Reference slice: copy this shape (route -> screen -> store -> api) for new screens.
export function ProductsListScreen() {
  const { t } = useTranslation();
  const shopId = useAuthStore((state) => state.shopId);
  const { products, loading, error, fetchProducts } = useProductStore();

  useEffect(() => {
    void fetchProducts(shopId);
  }, [fetchProducts, shopId]);

  return (
    <Screen>
      <Text variant="heading" className="py-4">
        {t('products.title')}
      </Text>
      {loading ? (
        <LoadingState message={t('common.loading')} />
      ) : error ? (
        <ErrorState
          message={error === NOT_SIGNED_IN ? t('common.notSignedIn') : t('common.error')}
          retryLabel={t('common.retry')} onRetry={() => void fetchProducts(shopId)} />
      ) : products.length === 0 ? (
        <EmptyState message={t('products.empty')} />
      ) : (
        <FlashList data={products} keyExtractor={(item) => item.id} renderItem={({ item }) => <ProductRow product={item} />} />
      )}
    </Screen>
  );
}
