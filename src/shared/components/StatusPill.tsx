import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/shared/theme/colors";

type StatusTone = "neutral" | "active" | "success" | "warning" | "danger";

const toneMap = {
  neutral: { bg: colors.surfaceAlt, text: colors.muted },
  active: { bg: colors.brandSubtle, text: colors.brand },
  success: { bg: colors.successSubtle, text: colors.success },
  warning: { bg: colors.warningSubtle, text: colors.warning },
  danger: { bg: colors.dangerSubtle, text: colors.danger }
};

export function StatusPill({ label, tone = "neutral" }: { label: string; tone?: StatusTone }) {
  const selected = toneMap[tone];

  return (
    <View style={[styles.pill, { backgroundColor: selected.bg }]}>
      <Text style={[styles.label, { color: selected.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  label: {
    fontSize: 11,
    fontWeight: "900"
  }
});
