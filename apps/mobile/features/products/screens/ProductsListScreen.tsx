import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { useAuthStore } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { Button, EmptyState, ErrorState, LoadingState, Screen, Text } from '@/shared/ui';

import { CategoryChips } from '../components/CategoryChips';
import { ProductRow } from '../components/ProductRow';
import { ProductSearchBar } from '../components/ProductSearchBar';
import { filterProducts, listCategories } from '../model/product';
import { NOT_SIGNED_IN, useProductStore } from '../store/productStore';

// Reference slice: copy this shape (route -> screen -> store -> api) for new screens.
export function ProductsListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const shopId = useAuthStore((state) => state.shopId);
  const { products, loading, error, fetchProducts } = useProductStore();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  useEffect(() => {
    void fetchProducts(shopId);
  }, [fetchProducts, shopId]);

  const categories = useMemo(() => listCategories(products), [products]);
  // A selected category that disappears after a refetch falls back to "All".
  const activeCategory = category !== null && categories.includes(category) ? category : null;
  const visible = useMemo(
    () => filterProducts(products, { query, category: activeCategory }),
    [products, query, activeCategory],
  );

  return (
    <Screen>
      <View className="flex-row items-center justify-between py-4">
        <Text variant="heading">{t('products.title')}</Text>
        {shopId ? <Button label={t('products.add')} onPress={() => router.push('/products/new')} /> : null}
      </View>
      {loading ? (
        <LoadingState message={t('common.loading')} />
      ) : error ? (
        <ErrorState
          message={error === NOT_SIGNED_IN ? t('common.notSignedIn') : t('common.error')}
          retryLabel={t('common.retry')} onRetry={() => void fetchProducts(shopId)} />
      ) : products.length === 0 ? (
        <EmptyState message={t('products.empty')} />
      ) : (
        <>
          <ProductSearchBar value={query} onChange={setQuery} placeholder={t('products.searchPlaceholder')} clearLabel={t('products.clearSearch')} />
          {categories.length > 0 ? (
            <CategoryChips categories={categories} selected={activeCategory} onSelect={setCategory} allLabel={t('products.allCategories')} />
          ) : null}
          {visible.length === 0 ? (
            <EmptyState message={t('products.noMatches')} />
          ) : (
            <FlashList
              data={visible}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => <ProductRow product={item} />}
            />
          )}
        </>
      )}
    </Screen>
  );
}
