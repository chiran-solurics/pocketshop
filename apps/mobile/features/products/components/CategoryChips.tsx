import { Pressable, ScrollView } from 'react-native';

import { Text } from '@/shared/ui';

type Props = {
  categories: string[];
  selected: string | null;
  onSelect: (category: string | null) => void;
  allLabel: string;
};

export function CategoryChips({ categories, selected, onSelect, allLabel }: Props) {
  const options: { key: string; label: string; value: string | null }[] = [
    { key: '__all__', label: allLabel, value: null },
    ...categories.map((category) => ({ key: category, label: category, value: category })),
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      className="mb-3 grow-0"
      contentContainerClassName="gap-2"
    >
      {options.map((option) => {
        const active = option.value === selected;
        return (
          <Pressable
            key={option.key}
            onPress={() => onSelect(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            className={active ? 'min-h-12 justify-center rounded-card bg-brand px-4' : 'min-h-12 justify-center rounded-card bg-surface px-4'}
          >
            <Text className={active ? 'text-surface' : 'text-ink'}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
