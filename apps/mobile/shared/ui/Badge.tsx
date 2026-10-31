import { View } from 'react-native';

import { Text } from './Text';

type Variant = 'green' | 'amber' | 'red' | 'grey';

const variantClass: Record<Variant, { box: string; text: string }> = {
  green: { box: 'bg-green-100', text: 'text-green-800' },
  amber: { box: 'bg-amber-100', text: 'text-amber-800' },
  red: { box: 'bg-red-100', text: 'text-red-800' },
  grey: { box: 'bg-gray-100', text: 'text-gray-700' },
};

export type BadgeProps = { label: string; variant?: Variant };

export function Badge({ label, variant = 'grey' }: BadgeProps) {
  const styles = variantClass[variant];
  return (
    <View className={`self-start rounded-full px-2 py-0.5 ${styles.box}`}>
      <Text className={`text-xs font-semibold ${styles.text}`}>{label}</Text>
    </View>
  );
}
