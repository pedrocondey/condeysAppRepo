import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { vars } from "nativewind";

// ─── CSS variable sets ────────────────────────────────────────────────────────

const DARK_VARS = vars({
  "--color-background": "#0F0F0F",
  "--color-surface": "#1A1A1A",
  "--color-surface-elevated": "#252525",
  "--color-surface-border": "#2E2E2E",
  "--color-text-primary": "#FFFFFF",
  "--color-text-secondary": "#A0A0A0",
  "--color-text-muted": "#606060",
});

const LIGHT_VARS = vars({
  "--color-background": "#F5F5F5",
  "--color-surface": "#FFFFFF",
  "--color-surface-elevated": "#EBEBEB",
  "--color-surface-border": "#E0E0E0",
  "--color-text-primary": "#111111",
  "--color-text-secondary": "#555555",
  "--color-text-muted": "#888888",
});

// ─── Context ──────────────────────────────────────────────────────────────────

interface ThemeContextValue {
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  isDark: true,
  toggleTheme: () => {},
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

// ─── Provider ─────────────────────────────────────────────────────────────────

const STORAGE_KEY = "app_theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(true);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((value) => {
      if (value === "light") setIsDark(false);
      setLoaded(true);
    });
  }, []);

  const toggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    await AsyncStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
  };

  if (!loaded) return null;

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      <View style={[{ flex: 1 }, isDark ? DARK_VARS : LIGHT_VARS]}>
        {children}
      </View>
    </ThemeContext.Provider>
  );
}
