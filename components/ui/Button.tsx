import { TouchableOpacity, Text, ActivityIndicator, View } from "react-native";
import { ReactNode } from "react";

interface ButtonProps {
  onPress: () => void;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
}

const variants = {
  primary: "bg-primary active:bg-primary-600",
  secondary: "bg-surface-elevated border border-surface-border",
  ghost: "bg-transparent",
  danger: "bg-error active:opacity-80",
};

const labelVariants = {
  primary: "text-white font-semibold",
  secondary: "text-text-primary font-semibold",
  ghost: "text-primary font-semibold",
  danger: "text-white font-semibold",
};

const sizes = {
  sm: "px-4 py-2 rounded-xl",
  md: "px-5 py-3.5 rounded-2xl",
  lg: "px-6 py-4 rounded-2xl",
};

const textSizes = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-base",
};

export function Button({
  onPress,
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  fullWidth = false,
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      className={`
        ${variants[variant]}
        ${sizes[size]}
        ${fullWidth ? "w-full" : ""}
        ${isDisabled ? "opacity-50" : ""}
        flex-row items-center justify-center gap-2
      `}
      activeOpacity={0.8}
    >
      {loading && (
        <ActivityIndicator
          size="small"
          color={variant === "primary" ? "#fff" : "#FF5A00"}
        />
      )}
      {typeof children === "string" ? (
        <Text
          className={`${labelVariants[variant]} ${textSizes[size]} text-center`}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </TouchableOpacity>
  );
}
