import React, { useCallback, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing, typeScale } from "@/theme/tokens";

interface ScreenContainerProps {
  title: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
  contentStyle?: ViewStyle;
  onRefresh?: () => Promise<void> | void;
  refreshing?: boolean;
}

export function ScreenContainer({
  title,
  subtitle,
  rightAction,
  children,
  contentStyle,
  onRefresh,
  refreshing,
}: ScreenContainerProps) {
  const { colors } = useTheme();
  const [internalRefreshing, setInternalRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    if (!onRefresh || internalRefreshing) {
      return;
    }
    setInternalRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setInternalRefreshing(false);
    }
  }, [onRefresh, internalRefreshing]);

  const isRefreshing = refreshing ?? internalRefreshing;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={["top", "left", "right"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void handleRefresh()}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          ) : undefined
        }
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
