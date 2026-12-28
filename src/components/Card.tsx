import React from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing } from "@/theme/tokens";

type CardTone = "default" | "accent" | "primary" | "water";

interface CardProps {
  children: React.ReactNode;
  tone?: CardTone;
  style?: ViewStyle;
}

export function Card({ children, tone = "default", style }: CardProps) {
  const { colors } = useTheme();

  const backgroundColor =
    tone === "accent"
      ? colors.accentSoft
      : tone === "primary"
        ? colors.primarySoft
        : tone === "water"
          ? colors.waterSoft
          : colors.surface;

  const borderColor =
    tone === "accent"
      ? colors.accent
      : tone === "primary"
        ? colors.primary
        : tone === "water"
          ? colors.water
          : colors.border;

  return (
    <View style={[styles.card, { backgroundColor, borderColor }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.sm,
  },
});
