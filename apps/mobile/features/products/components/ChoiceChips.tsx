import { Pressable, View } from 'react-native';

import { Text } from '@/shared/ui';

export type Choice<T> = { value: T; label: string };

type Props<T> = {
  label: string;
  choices: Choice<T>[];
  selected: T;
  onSelect: (value: T) => void;
};

// Pick one value from a short fixed list, for example the unit or the category.
export function ChoiceChips<T extends string | null>({ label, choices, selected, onSelect }: Props<T>) {
  return (
    <View className="mb-4 gap-1">
      <Text variant="subheading">{label}</Text>
      <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={label}>
        {choices.map((choice) => {
          const active = choice.value === selected;
          return (
            <Pressable
              key={choice.value ?? '__none__'}
              onPress={() => onSelect(choice.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              className={
                active
                  ? 'min-h-12 justify-center rounded-card bg-brand px-4'
                  : 'min-h-12 justify-center rounded-card bg-surface px-4'
              }
            >
              <Text className={active ? 'text-surface' : 'text-ink'}>{choice.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
