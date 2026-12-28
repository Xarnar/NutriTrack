import React, { createContext, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import {
  darkColors,
  lightColors,
  type ColorSchemeName,
  type ThemeColors,
} from "./tokens";

interface ThemeContextValue {
  scheme: ColorSchemeName;
  colors: ThemeColors;
  isDark: boolean;
  setSchemeOverride: (scheme: ColorSchemeName | null) => void;
  toggleScheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [override, setOverride] = useState<ColorSchemeName | null>(null);

  const scheme: ColorSchemeName =
    override ?? (systemScheme === "dark" ? "dark" : "light");

  const value = useMemo<ThemeContextValue>(
    () => ({
      scheme,
      colors: scheme === "dark" ? darkColors : lightColors,
      isDark: scheme === "dark",
      setSchemeOverride: setOverride,
      toggleScheme: () => {
        setOverride((prev) => {
          const current = prev ?? (systemScheme === "dark" ? "dark" : "light");
          return current === "dark" ? "light" : "dark";
        });
      },
    }),
    [scheme, systemScheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme debe usarse dentro de ThemeProvider");
  }
  return ctx;
}
