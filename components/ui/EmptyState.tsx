import { View, Text } from "react-native";
import { ReactNode } from "react";
import { Button } from "@/components/ui/Button";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <View className="items-center py-12 px-6 gap-4">
      <View className="w-16 h-16 bg-surface-elevated border border-surface-border rounded-2xl items-center justify-center">
        {icon}
      </View>
      <Text className="text-text-primary text-lg font-semibold text-center">
        {title}
      </Text>
      <Text className="text-text-muted text-sm text-center max-w-[280px]">
        {description}
      </Text>
      {!!actionLabel && !!onAction && (
        <Button onPress={onAction} size="sm">
          {actionLabel}
        </Button>
      )}
    </View>
  );
}
