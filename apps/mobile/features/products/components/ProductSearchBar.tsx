import { TextInput } from 'react-native';

type Props = {
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
};

export function ProductSearchBar({ value, onChange, placeholder }: Props) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      accessibilityLabel={placeholder}
      autoCorrect={false}
      autoCapitalize="none"
      clearButtonMode="while-editing"
      className="mb-3 min-h-12 rounded-card bg-surface px-4 text-ink placeholder:text-muted"
    />
  );
}
