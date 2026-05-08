import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BackButton } from "@/shared/components/BackButton";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type ScreenHeaderProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
  titleAlign?: "center" | "left";
};

export function ScreenHeader({ eyebrow, title, subtitle, onBack, right, titleAlign = "center" }: ScreenHeaderProps) {
  const colors = useColors();
  const isLeft = titleAlign === "left";

  return (
    <View style={[styles.header, isLeft && styles.headerLeft]}>
      {onBack ? (
        <BackButton onPress={onBack} style={styles.backButton} />
      ) : null}

      <View style={[styles.copy, isLeft && styles.copyLeft, isLeft && onBack && styles.copyLeftWithBack]}>
        {eyebrow ? (
          <Text style={[styles.eyebrow, isLeft && styles.textLeft, { color: colors.textTertiary }]}>
            {eyebrow}
          </Text>
        ) : null}
        <Text style={[styles.title, isLeft && styles.textLeft, { color: colors.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, isLeft && styles.textLeft, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right ? <View style={styles.right}>{right}</View> : null}

      <View style={[styles.separator, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: "relative",
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  headerLeft: {
    alignItems: "flex-start",
    justifyContent: "flex-start",
  },
  backButton: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    alignItems: "center",
    paddingHorizontal: 52,
  },
  copyLeft: {
    alignItems: "flex-start",
    paddingHorizontal: 0,
  },
  copyLeftWithBack: {
    paddingLeft: 52,
  },
  eyebrow: {
    ...typography.overline,
    textTransform: "uppercase",
    marginBottom: 4,
    textAlign: "center",
  },
  title: {
    ...typography.h1,
    textAlign: "center",
  },
  subtitle: {
    ...typography.body,
    marginTop: 4,
    textAlign: "center",
  },
  textLeft: {
    textAlign: "left",
  },
  right: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  separator: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
});
