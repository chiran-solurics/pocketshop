import '../global.css';
import '@/shared/i18n';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { useSyncStore } from '@/features/sync';

export default function RootLayout() {
  const startSync = useSyncStore((state) => state.start);

  useEffect(() => startSync(), [startSync]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="dark" />
    </>
  );
}
