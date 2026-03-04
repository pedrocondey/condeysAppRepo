import { View, Text } from "react-native";

interface BadgeProps {
  label: string;
  variant?: "default" | "success" | "warning" | "error" | "primary";
}

const variants = {
  default: { bg: "bg-surface-elevated", text: "text-text-secondary" },
  success: { bg: "bg-success/20", text: "text-success" },
  warning: { bg: "bg-warning/20", text: "text-warning" },
  error: { bg: "bg-error/20", text: "text-error" },
  primary: { bg: "bg-primary/20", text: "text-primary" },
};

export function Badge({ label, variant = "default" }: BadgeProps) {
  const { bg, text } = variants[variant];
  return (
    <View className={`${bg} px-2.5 py-1 rounded-full`}>
      <Text className={`${text} text-xs font-semibold`}>{label}</Text>
    </View>
  );
}
