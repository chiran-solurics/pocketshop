
import { Tabs } from 'expo-router';

import { SyncBadge } from '@/features/sync';
import { useTranslation } from '@/shared/i18n';

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#0F4C45',
        headerRight: () => <SyncBadge />,
      }}
    >
      <Tabs.Screen
        name="sales"
        options={{ title: t('tabs.sales') }}
      />

      <Tabs.Screen
        name="products"
        options={{ title: t('tabs.products') }}
      />

      <Tabs.Screen
        name="stock"
        options={{ title: t('tabs.stock') }}
      />


      <Tabs.Screen
        name="naya"
        options={{ title: t('tabs.naya') }}
      />

      <Tabs.Screen
        name="reports"
        options={{ title: t('tabs.reports') }}
      />
    </Tabs>
  );
}
