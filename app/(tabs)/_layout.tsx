import React from "react";
import { Feather } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useTheme } from "@/theme/ThemeProvider";
import { fontFamilies, TOUCH_TARGET_MIN } from "@/theme/tokens";

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          minHeight: 62,
          paddingBottom: 6,
          paddingTop: 6,
        },
        tabBarItemStyle: {
          minHeight: TOUCH_TARGET_MIN,
        },
        tabBarLabelStyle: {
          fontFamily: fontFamilies.bodyMedium,
          fontSize: 12,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Hoy",
          tabBarAccessibilityLabel: "Hoy, resumen diario y registros rápidos",
          tabBarIcon: ({ color, size }) => (
            <Feather
              name="sun"
              size={size - 2}
              color={typeof color === "string" ? color : colors.tabInactive}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="recipes"
        options={{
          title: "Recetas",
          tabBarAccessibilityLabel: "Recetas y sugerencias para cocinar",
          tabBarIcon: ({ color, size }) => (
            <Feather
              name="book-open"
              size={size - 2}
              color={typeof color === "string" ? color : colors.tabInactive}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="pantry"
        options={{
          title: "Despensa",
          tabBarAccessibilityLabel: "Despensa e inventario de alimentos",
          tabBarIcon: ({ color, size }) => (
            <Feather
              name="package"
              size={size - 2}
              color={typeof color === "string" ? color : colors.tabInactive}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="shopping"
        options={{
          title: "Compras",
          tabBarAccessibilityLabel: "Lista de compras",
          tabBarIcon: ({ color, size }) => (
            <Feather
              name="check-square"
              size={size - 2}
              color={typeof color === "string" ? color : colors.tabInactive}
            />
          ),
        }}
      />
    </Tabs>
  );
}
