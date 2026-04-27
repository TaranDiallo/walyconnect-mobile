import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/shared/theme/colors";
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
  return (
    <View style={[styles.base, variantStyles[variant], { padding }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
});

const variantStyles = StyleSheet.create({
  default: {
    ...shadows.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  elevated: {
    ...shadows.md,
  },
  flat: {
    backgroundColor: colors.surfaceAlt,
  },
  outlined: {
    borderWidth: 1,
    borderColor: colors.border,
  },
});
