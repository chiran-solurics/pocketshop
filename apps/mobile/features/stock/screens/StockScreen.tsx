
import { useEffect, useMemo, useState } from 'react';
import { FlashList } from '@shopify/flash-list';

import { useAuthStore } from '@/features/auth';
import { ProductSearchBar } from '@/features/products/components/ProductSearchBar';
import { useTranslation } from '@/shared/i18n';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  Text,
} from '@/shared/ui';

import { StockRow } from '../components/StockRow';
import { filterStockProducts } from '../model/stock';
import {
  NOT_SIGNED_IN,
  useStockStore,
} from '../store/stockStore';

export function StockScreen() {
  const { t } = useTranslation();

  const shopId = useAuthStore((state) => state.shopId);

  const {
    products,
    loading,
    error,
    fetchStock,
  } = useStockStore();

  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void fetchStock(shopId);
  }, [fetchStock, shopId]);

  const visibleProducts = useMemo(
    () => filterStockProducts(products, query),
    [products, query],
  );

  const handleRefresh = async () => {
    setRefreshing(true);

    try {
      await fetchStock(shopId, { silent: true });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Screen className="flex-1 px-4 py-4">
      <Text variant="heading" className="mb-4">
        {t('stock.title')}
      </Text>

      {loading ? (
        <LoadingState message={t('common.loading')} />
      ) : error ? (
        <ErrorState
          message={
            error === NOT_SIGNED_IN
              ? t('common.notSignedIn')
              : t('common.error')
          }
          retryLabel={t('common.retry')}
          onRetry={() => void fetchStock(shopId)}
        />
      ) : products.length === 0 ? (
        <EmptyState message={t('stock.empty')} />
      ) : (
        <>
          <ProductSearchBar
            value={query}
            onChange={setQuery}
            placeholder={t('stock.searchPlaceholder')}
            clearLabel={t('stock.clearSearch')}
          />

          {visibleProducts.length === 0 ? (
            <EmptyState message={t('stock.noMatches')} />
          ) : (
            <FlashList
              data={visibleProducts}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              refreshing={refreshing}
              onRefresh={() => void handleRefresh()}
              renderItem={({ item }) => (
                <StockRow product={item} />
              )}
            />
          )}
        </>
      )}
    </Screen>
  );
}
