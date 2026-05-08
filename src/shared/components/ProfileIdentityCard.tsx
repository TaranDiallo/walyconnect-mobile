import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Avatar } from "./Avatar";
import { Card } from "./Card";
import { StatusPill } from "./StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type PillVariant = NonNullable<ComponentProps<typeof StatusPill>["variant"]>;

type Props = {
  name: string;
  meta?: string;
  pillLabel?: string;
  pillVariant?: PillVariant;
  uri?: string | null;
  onEdit?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function ProfileIdentityCard({
  name,
  meta,
  pillLabel,
  pillVariant = "neutral",
  uri,
  onEdit,
  style,
}: Props) {
  const colors = useColors();

  return (
    <Card style={[styles.card, style]}>
      <Avatar name={name} size={48} uri={uri} />
      <View style={styles.copy}>
        <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
        {meta ? <Text style={[styles.meta, { color: colors.textSecondary }]}>{meta}</Text> : null}
      </View>
      {pillLabel ? <StatusPill label={pillLabel} variant={pillVariant} /> : null}
      {onEdit ? (
        <Pressable
          onPress={onEdit}
          hitSlop={8}
          style={[styles.editBtn, { backgroundColor: colors.primarySubtle }]}
        >
          <Ionicons name="create" size={22} color={colors.primary} />
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  copy: { flex: 1 },
  name: { ...typography.h3 },
  meta: { ...typography.caption, marginTop: spacing.xs },
  editBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
});
