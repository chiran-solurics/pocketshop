import { View } from 'react-native';
import { Tabs } from 'expo-router';

import { SyncBadge } from '@/features/sync';
import { useTranslation } from '@/shared/i18n';
import { LanguagePicker } from '@/shared/ui';

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: '#0F4C45', headerRight: () => (<View className="mr-2 flex-row items-center gap-2"><LanguagePicker /><SyncBadge /></View>) }}>
      <Tabs.Screen name="sales" options={{ title: t('tabs.sales') }} />
      <Tabs.Screen name="products" options={{ title: t('tabs.products') }} />
      <Tabs.Screen name="naya" options={{ title: t('tabs.naya') }} />
      <Tabs.Screen name="reports" options={{ title: t('tabs.reports') }} />
    </Tabs>
  );
}
