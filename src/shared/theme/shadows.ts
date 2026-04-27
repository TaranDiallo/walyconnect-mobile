import { Platform, ViewStyle } from "react-native";

const ios = (h: number, r: number, o: number): ViewStyle => ({
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: h },
  shadowOpacity: o,
  shadowRadius: r,
});

const android = (e: number): ViewStyle => ({
  elevation: e,
});

export const shadows = {
  none: {} as ViewStyle,
  sm: Platform.select({ ios: ios(1, 3, 0.06), android: android(2), default: {} })!,
  md: Platform.select({ ios: ios(2, 8, 0.08), android: android(4), default: {} })!,
  lg: Platform.select({ ios: ios(4, 16, 0.10), android: android(8), default: {} })!,
} as const;
