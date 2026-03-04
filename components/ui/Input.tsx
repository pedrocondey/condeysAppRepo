import { View, Text, TextInput, TextInputProps } from "react-native";

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, ...props }: InputProps) {
  return (
    <View className="gap-1.5">
      {label && (
        <Text className="text-text-secondary text-sm font-medium">{label}</Text>
      )}
      <TextInput
        className={`
          bg-surface-elevated border rounded-2xl px-4 py-3.5
          text-text-primary text-base
          ${error ? "border-error" : "border-surface-border"}
        `}
        placeholderTextColor="#606060"
        selectionColor="#FF5A00"
        autoCapitalize="none"
        {...props}
      />
      {!!error && (
        <Text className="text-error text-xs font-medium">{error}</Text>
      )}
      {!!hint && !error && (
        <Text className="text-text-muted text-xs">{hint}</Text>
      )}
    </View>
  );
}
