import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, typeScale } from "@/theme/tokens";

type BadgeVariant = "neutral" | "primary" | "accent" | "water";

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

export function Badge({ label, variant = "neutral" }: BadgeProps) {
  const { colors } = useTheme();

  const backgroundColor =
    variant === "primary"
      ? colors.primarySoft
      : variant === "accent"
        ? colors.accentSoft
        : variant === "water"
          ? colors.waterSoft
          : colors.surfaceMuted;

  const textColor =
    variant === "primary"
      ? colors.primary
      : variant === "accent"
        ? colors.accentText
        : variant === "water"
          ? colors.water
          : colors.textMuted;

  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Text style={[typeScale.caption, { color: textColor, fontWeight: "600" }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
});
