import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type HomeHeaderProps = {
  greeting: string;
  title: string;
  onNotificationPress: () => void;
  hasUnread?: boolean;
};

export function HomeHeader({ greeting, title, onNotificationPress, hasUnread = false }: HomeHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.copy}>
        <Text style={styles.eyebrow}>{greeting}</Text>
        <Text style={styles.title}>{title}</Text>
      </View>
      <Pressable
        onPress={onNotificationPress}
        style={({ pressed }) => [styles.bellButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Notifications"
      >
        <Ionicons name="notifications-outline" size={22} color={colors.text} />
        {hasUnread && <View style={styles.bellBadge} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
  },
  copy: { flex: 1 },
  eyebrow: {
    ...typography.label,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  title: { ...typography.h1, color: colors.text },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  bellBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
  },
  pressed: { opacity: 0.75 },
});
