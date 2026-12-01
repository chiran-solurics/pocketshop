import { TextInput, View, type TextInputProps } from 'react-native';

import { Text } from '@/shared/ui';

type Props = Pick<TextInputProps, 'keyboardType' | 'autoCapitalize' | 'maxLength'> & {
  label: string;
  value: string;
  onChange: (text: string) => void;
  hint?: string;
  error?: string;
};

export function FormField({ label, value, onChange, hint, error, ...inputProps }: Props) {
  return (
    <View className="mb-4 gap-1">
      <Text variant="subheading">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        accessibilityLabel={label}
        autoCorrect={false}
        className={
          error
            ? 'min-h-12 rounded-card border border-danger bg-surface px-4 text-ink'
            : 'min-h-12 rounded-card border border-surface bg-surface px-4 text-ink'
        }
        {...inputProps}
      />
      {error ? (
        <Text variant="caption" className="text-danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption">{hint}</Text>
      ) : null}
    </View>
  );
}
