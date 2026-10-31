import { View, type ViewProps } from 'react-native';

export type CardProps = ViewProps & { className?: string };

export function Card({ className = '', ...props }: CardProps) {
  return <View className={`rounded-card bg-surface p-4 shadow-sm ${className}`} {...props} />;
}
