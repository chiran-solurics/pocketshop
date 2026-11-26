import { Pressable, TextInput, View } from 'react-native';

import { Text } from '@/shared/ui';

type Props = {
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  clearLabel: string;
};

// clearButtonMode is iOS only, so the clear button is drawn here for Android and web too.
export function ProductSearchBar({ value, onChange, placeholder, clearLabel }: Props) {
  return (
    <View className="mb-3 flex-row items-center rounded-card bg-surface">
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        autoCapitalize="none"
        className="min-h-12 flex-1 px-4 text-ink placeholder:text-muted"
      />
      {value !== '' ? (
        <Pressable
          onPress={() => onChange('')}
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          hitSlop={8}
          className="min-h-12 min-w-12 items-center justify-center"
        >
          <Text className="text-muted">×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
