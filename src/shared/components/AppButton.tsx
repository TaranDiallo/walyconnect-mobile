import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";

type AppButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: ReactNode;
  variant?: ButtonVariant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function AppButton({ label, onPress, icon, variant = "primary", disabled, style }: AppButtonProps) {
  const labelStyle = labelStyles[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style
      ]}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text style={[styles.label, labelStyle]}>{label}</Text>
    </Pressable>
  );
}

const labelStyles = StyleSheet.create({
  primary: {
    color: colors.white
  },
  secondary: {
    color: colors.text
  },
  outline: {
    color: colors.text
  },
  ghost: {
    color: colors.primary
  },
  danger: {
    color: colors.white
  }
});

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radii.sm,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8
  },
  primary: {
    backgroundColor: colors.primary
  },
  secondary: {
    backgroundColor: colors.surfaceAlt
  },
  outline: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border
  },
  ghost: {
    backgroundColor: "transparent"
  },
  danger: {
    backgroundColor: colors.danger
  },
  disabled: {
    opacity: 0.45
  },
  pressed: {
    transform: [{ scale: 0.98 }]
  },
  icon: {
    alignItems: "center",
    justifyContent: "center"
  },
  label: {
    fontSize: 15,
    fontWeight: "800"
  }
});
