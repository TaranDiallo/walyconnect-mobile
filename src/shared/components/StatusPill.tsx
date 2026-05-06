import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";

type PillVariant = "neutral" | "active" | "success" | "warning" | "danger";

type StatusPillProps = {
  label: string;
  variant?: PillVariant;
  icon?: keyof typeof Ionicons.glyphMap;
};

export function StatusPill({ label, variant = "neutral", icon }: StatusPillProps) {
  const colors = useColors();

  const pillColors: Record<PillVariant, { bg: string; text: string }> = {
    neutral: { bg: colors.surfaceAlt, text: colors.textSecondary },
    active: { bg: colors.primarySubtle, text: colors.primaryText },
    success: { bg: colors.successSubtle, text: colors.successText },
    warning: { bg: colors.warningSubtle, text: colors.warningText },
    danger: { bg: colors.dangerSubtle, text: colors.dangerText },
  };

  const { bg, text } = pillColors[variant];

  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={text} /> : null}
      <Text style={[styles.label, { color: text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs - 1,
    borderRadius: radii.pill,
    alignSelf: "flex-start",
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
});
