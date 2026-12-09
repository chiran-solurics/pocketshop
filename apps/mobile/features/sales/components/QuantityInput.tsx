import { TextInput, View } from 'react-native';

import type { Unit } from '@/shared/types';
import { Text } from '@/shared/ui';

type QuantityInputProps = {
    label: string;
    value: string;
    unit: Unit;
    onChange: (value: string) => void;
    error?: string;
};

export function QuantityInput({
    label,
    value,
    unit,
    onChange,
    error,
}: QuantityInputProps) {
    const wholeNumbersOnly =
        unit === 'piece' || unit === 'pack' || unit === 'box';

    return (
        <View className="gap-2">
            <Text variant="body">{label}</Text>
            <TextInput
                accessibilityLabel={label}
                value={value}
                onChangeText={onChange}
                keyboardType={wholeNumbersOnly ? 'number-pad' : 'decimal-pad'}
                className="min-h-12 rounded-card border border-muted bg-surface px-4 text-ink"
            />
            {error ? (
                <Text variant="caption" className="text-danger">
                    {error}
                </Text>
            ) : null}
        </View>
    );
}