import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

export type ScreenProps = { children: ReactNode; className?: string };

export function Screen({ children, className = '' }: ScreenProps) {
  return <SafeAreaView className={`flex-1 bg-canvas px-4 ${className}`}>{children}</SafeAreaView>;
}
