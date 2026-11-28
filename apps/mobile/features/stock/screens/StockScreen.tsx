
import { useEffect, useMemo, useState } from 'react';
import { FlashList } from '@shopify/flash-list';
import { TextInput, View } from 'react-native';

import { useAuthStore } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  Text,
} from '@/shared/ui';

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

  useEffect(() => {
    void fetchStock(shopId);
  }, [fetchStock, shopId]);

  const visibleProducts = useMemo(() => {
    const search = query.trim().toLowerCase();

    if (!search) return products;

    return products.filter((product) =>
      product.name.toLowerCase().includes(search)
    );
  }, [products, query]);

  return (
    <Screen>
      <View className="flex-1 px-4 py-4">
        <Text variant="heading" className="mb-4">
          Stock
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
          <EmptyState message="No stock items available." />
        ) : (
          <>
            <View className="mb-4 rounded-lg border border-gray-300 px-3 py-2">
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search stock items..."
                autoCapitalize="none"
              />
            </View>

            {visibleProducts.length === 0 ? (
              <EmptyState message="No matching stock items found." />
            ) : (
              <FlashList
                data={visibleProducts}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <View className="mb-3 rounded-xl border border-gray-200 p-4">
                    <View className="flex-row items-center justify-between">
                      <Text className="font-semibold">
                        {item.name}
                      </Text>

                      <Text
                        className={
                          item.qty < 0
                            ? 'text-red-600'
                            : item.qty === 0
                              ? 'text-amber-600'
                              : 'text-green-600'
                        }
                      >
                        {item.qty < 0
                          ? 'Negative Stock'
                          : item.qty === 0
                            ? 'Out of Stock'
                            : 'In Stock'}
                      </Text>
                    </View>

                    <Text variant="caption" className="mt-2">
                      Available: {item.qty} {item.unit}
                    </Text>
                  </View>
                )}
              />
            )}
          </>
        )}
      </View>
    </Screen>
  );
}
