import { View, Text } from "react-native";
import { ReactNode } from "react";

interface StatCardProps {
  icon: ReactNode;
  value: number | string;
  label: string;
}

export function StatCard({ icon, value, label }: StatCardProps) {
  return (
    <View className="flex-1 bg-surface-elevated border border-surface-border rounded-2xl p-4 items-center gap-2">
      <View className="w-10 h-10 bg-primary/10 rounded-xl items-center justify-center">
        {icon}
      </View>
      <Text className="text-text-primary text-2xl font-bold">{value}</Text>
      <Text className="text-text-muted text-xs">{label}</Text>
    </View>
  );
}
