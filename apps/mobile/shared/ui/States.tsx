import { ActivityIndicator, View } from 'react-native';

import { Button } from './Button';
import { Text } from './Text';

export function LoadingState({ message }: { message: string }) {
  return (
    <View className="flex-1 items-center justify-center gap-3">
      <ActivityIndicator color="#0F4C45" />
      <Text variant="caption">{message}</Text>
    </View>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View className="flex-1 items-center justify-center p-6">
      <Text variant="caption" className="text-center">
        {message}
      </Text>
    </View>
  );
}

export function ErrorState({ message, retryLabel, onRetry }: { message: string; retryLabel: string; onRetry: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-4 p-6">
      <Text className="text-center text-danger">{message}</Text>
      <Button label={retryLabel} variant="secondary" onPress={onRetry} />
    </View>
  );
}
