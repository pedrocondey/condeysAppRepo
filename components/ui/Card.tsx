import { View, ViewProps, Platform } from "react-native";
import { ReactNode } from "react";

interface CardProps extends ViewProps {
  children: ReactNode;
  elevated?: boolean;
}

const shadowStyle = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  android: { elevation: 3 },
  default: {},
});

export function Card({ children, elevated = false, className, style, ...props }: CardProps) {
  return (
    <View
      className={`
        ${elevated ? "bg-surface-elevated" : "bg-surface"}
        rounded-2xl p-4 border border-surface-border
        ${className ?? ""}
      `}
      style={[elevated ? shadowStyle : undefined, style]}
      {...props}
    >
      {children}
    </View>
  );
}
