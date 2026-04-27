export const colors = {
  // Brand
  primary: "#136db4",
  primaryDark: "#0f5a9a",
  primaryLight: "#1a85d6",
  primarySubtle: "#e8f2fb",
  primaryText: "#0d5fa0",

  // Surfaces
  background: "#f5f6f8",
  surface: "#ffffff",
  surfaceAlt: "#eef0f3",
  surfaceRaised: "#ffffff",
  overlay: "rgba(0,0,0,0.04)" as string,

  // Borders
  border: "#e2e6eb",
  borderStrong: "#c8cdd6",
  borderFocus: "#136db4",

  // Text hierarchy
  text: "#0e1117",
  textSecondary: "#576070",
  textTertiary: "#8e97a5",
  textDisabled: "#bfc5ce",
  textInverse: "#ffffff",

  // Semantic — success
  success: "#0d7a44",
  successSubtle: "#e8f5ee",
  successText: "#085c33",

  // Semantic — warning
  warning: "#b06515",
  warningSubtle: "#fef5e4",
  warningText: "#8a4e10",

  // Semantic — danger
  danger: "#d12b20",
  dangerSubtle: "#fce8e6",
  dangerText: "#a82219",

  // Utilities
  white: "#ffffff",
  black: "#000000",
  transparent: "transparent" as string,
  rating: "#f59e0b",

  // ── Legacy aliases (keep to avoid breaking existing screens) ──
  muted: "#576070",
  mutedSoft: "#8e97a5",
  ink: "#0e1117",
  brand: "#136db4",
  brandSubtle: "#e8f2fb",
  accent: "#136db4",
  accentSubtle: "#e8f2fb",
  blue: "#136db4",
  blueSubtle: "#e8f2fb",
} as const;
