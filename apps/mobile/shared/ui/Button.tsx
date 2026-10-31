import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';

import { Text } from './Text';

type Variant = 'primary' | 'secondary';

export type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: Variant;
  loading?: boolean;
  className?: string;
};

export function Button({ label, variant = 'primary', loading = false, disabled, className = '', ...props }: ButtonProps) {
  const isPrimary = variant === 'primary';
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      className={`min-h-12 flex-row items-center justify-center rounded-card px-4 ${
        isPrimary ? 'bg-brand' : 'border border-brand bg-surface'
      } ${isDisabled ? 'opacity-50' : ''} ${className}`}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? '#FFFFFF' : '#0F4C45'} />
      ) : (
        <Text className={`font-semibold ${isPrimary ? 'text-white' : 'text-brand'}`}>{label}</Text>
      )}
    </Pressable>
  );
}
