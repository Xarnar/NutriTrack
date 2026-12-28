/**
 * Tokens visuales oficiales de NutriTrack.
 * Fuente única de verdad: DESIGN.md
 */

export type ColorSchemeName = "light" | "dark";

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  primarySoft: string;
  accent: string;
  accentText: string;
  accentOnFill: string;
  accentSoft: string;
  water: string;
  waterText: string;
  waterSoft: string;
  success: string;
  warning: string;
  danger: string;
  tabInactive: string;
  focusRing: string;
}

export const lightColors: ThemeColors = {
  bg: "#FAF7F2",
  surface: "#FFFFFF",
  surfaceMuted: "#F2EDE4",
  border: "#E5DED3",
  text: "#1F2421",
  textMuted: "#5A625B",
  primary: "#2D6A4F",
  primaryText: "#FFFFFF",
  primarySoft: "#E3F0E8",
  accent: "#C96A2B",
  accentText: "#A8511A",
  accentOnFill: "#1F2421",
  accentSoft: "#FBECE1",
  water: "#1D6F8A",
  waterText: "#FFFFFF",
  waterSoft: "#E4F1F5",
  success: "#2D6A4F",
  warning: "#B45309",
  danger: "#B91C1C",
  tabInactive: "#5A625B",
  focusRing: "#2D6A4F",
};

export const darkColors: ThemeColors = {
  bg: "#141916",
  surface: "#1E2621",
  surfaceMuted: "#263029",
  border: "#2E3A33",
  text: "#F3EFE8",
  textMuted: "#A8B3AC",
  primary: "#52B788",
  primaryText: "#0F1A14",
  primarySoft: "#1F352A",
  accent: "#E08E55",
  accentText: "#E08E55",
  accentOnFill: "#1A120C",
  accentSoft: "#3A271B",
  water: "#4DA6C2",
  waterText: "#0B1A1F",
  waterSoft: "#173038",
  success: "#52B788",
  warning: "#EAB308",
  danger: "#F87171",
  tabInactive: "#A8B3AC",
  focusRing: "#52B788",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  card: 12,
  control: 8,
  pill: 999,
} as const;

export const fontFamilies = {
  displayMedium: "Fraunces_500Medium",
  displaySemiBold: "Fraunces_600SemiBold",
  bodyRegular: "PlusJakartaSans_400Regular",
  bodyMedium: "PlusJakartaSans_500Medium",
  bodySemiBold: "PlusJakartaSans_600SemiBold",
  monoMedium: "JetBrainsMono_500Medium",
} as const;

export const typeScale = {
  display: {
    fontFamily: fontFamilies.displaySemiBold,
    fontSize: 28,
    lineHeight: 34,
  },
  title: {
    fontFamily: fontFamilies.displayMedium,
    fontSize: 22,
    lineHeight: 28,
  },
  section: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 17,
    lineHeight: 24,
  },
  body: {
    fontFamily: fontFamilies.bodyRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  label: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
  },
  caption: {
    fontFamily: fontFamilies.bodyRegular,
    fontSize: 12,
    lineHeight: 16,
  },
  metric: {
    fontFamily: fontFamilies.monoMedium,
    fontSize: 22,
    lineHeight: 28,
    fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  },
} as const;

export const TOUCH_TARGET_MIN = 44;
