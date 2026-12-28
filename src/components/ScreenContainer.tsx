import React from "react";
import { ScrollView, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing, typeScale } from "@/theme/tokens";

interface ScreenContainerProps {
  title: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
  contentStyle?: ViewStyle;
}

export function ScreenContainer({
  title,
  subtitle,
  rightAction,
  children,
  contentStyle,
}: ScreenContainerProps) {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={["top", "left", "right"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inner}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={[typeScale.display, { color: colors.text }]} accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? (
                <Text style={[typeScale.body, { color: colors.textMuted, marginTop: spacing.xs }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
          </View>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
    alignItems: "center",
  },
  inner: {
    width: "100%",
    maxWidth: 960,
    gap: spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
  },
  rightAction: {
    paddingTop: spacing.xs,
  },
});
