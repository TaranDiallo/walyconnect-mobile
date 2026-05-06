import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";

type CardVariant = "default" | "elevated" | "flat" | "outlined";

type CardProps = {
  children: ReactNode;
  variant?: CardVariant;
  style?: StyleProp<ViewStyle>;
  padding?: number;
};

export function Card({ children, variant = "default", style, padding = spacing.lg }: CardProps) {
  const colors = useColors();

  const bg = variant === "flat" ? colors.surfaceAlt : colors.surface;

  const variantStyle: StyleProp<ViewStyle> =
    variant === "default"
      ? { ...shadows.sm, borderWidth: 1, borderColor: colors.border }
      : variant === "elevated"
      ? shadows.md
      : variant === "outlined"
      ? { borderWidth: 1, borderColor: colors.border }
      : {};

  return (
    <View style={[{ borderRadius: radii.lg, backgroundColor: bg, padding }, variantStyle, style]}>
      {children}
    </View>
  );
}
