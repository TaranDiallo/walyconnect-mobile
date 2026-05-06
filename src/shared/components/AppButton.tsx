import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "ghostDanger" | "danger";

type AppButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: ReactNode;
  variant?: ButtonVariant;
  size?: "default" | "small";
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

const spinnerColor: Record<ButtonVariant, string> = {
  primary: colors.white,
  secondary: colors.text,
  outline: colors.text,
  ghost: colors.primary,
  ghostDanger: colors.danger,
  danger: colors.white,
};

export function AppButton({
  label,
  onPress,
  icon,
  variant = "primary",
  size = "default",
  disabled,
  loading,
  style,
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        size === "small" && styles.small,
        styles[variant],
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor[variant]} />
      ) : (
        <>
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text style={[styles.label, size === "small" && styles.labelSmall, labelStyles[variant]]}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const labelStyles = StyleSheet.create({
  primary: { color: colors.white },
  secondary: { color: colors.text },
  outline: { color: colors.text },
  ghost: { color: colors.primary },
  ghostDanger: { color: colors.danger },
  danger: { color: colors.white },
});

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radii.md,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  small: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radii.sm,
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.surfaceAlt },
  outline: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  ghost: { backgroundColor: "transparent" },
  ghostDanger: { backgroundColor: "transparent" },
  danger: { backgroundColor: colors.danger },
  disabled: { opacity: 0.45 },
  pressed: { transform: [{ scale: 0.97 }] },
  icon: { alignItems: "center", justifyContent: "center" },
  label: { fontSize: 15, fontWeight: "700" },
  labelSmall: { fontSize: 13 },
});
