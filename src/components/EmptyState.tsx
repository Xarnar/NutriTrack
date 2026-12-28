import React from "react";
import { Feather } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, typeScale } from "@/theme/tokens";

interface EmptyStateProps {
  icon: React.ComponentProps<typeof Feather>["name"];
  title: string;
  description: string;
  hint?: string;
}

export function EmptyState({ icon, title, description, hint }: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: colors.surfaceMuted,
            borderColor: colors.border,
          },
        ]}
      >
        <Feather name={icon} size={22} color={colors.primary} />
      </View>
      <Text style={[typeScale.section, styles.centered, { color: colors.text }]}>
        {title}
      </Text>
      <Text style={[typeScale.body, styles.centered, { color: colors.textMuted }]}>
        {description}
      </Text>
      {hint ? (
        <Text
          style={[
            typeScale.caption,
            styles.centered,
            { color: colors.accentText, marginTop: spacing.xs },
          ]}
        >
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: radii.card,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    alignItems: "center",
    gap: spacing.sm,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  centered: {
    textAlign: "center",
    maxWidth: 440,
  },
});
