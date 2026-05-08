import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View, type ViewStyle, type StyleProp } from "react-native";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type HomeHeaderProps = {
  greeting: string;
  title: string;
  onNotificationPress: () => void;
  hasUnread?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function HomeHeader({ greeting, title, onNotificationPress, hasUnread = false, style }: HomeHeaderProps) {
  const colors = useColors();

  return (
    <View style={[styles.header, style]}>
      <View style={styles.copy}>
        <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>{greeting}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      </View>
      <Pressable
        onPress={onNotificationPress}
        style={({ pressed }) => [
          styles.bellButton,
          { backgroundColor: colors.surface, borderColor: colors.border },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Notifications"
      >
        <Ionicons name="notifications-outline" size={22} color={colors.text} />
        {hasUnread && <View style={[styles.bellBadge, { backgroundColor: colors.danger }]} />}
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
    ...typography.bodyMedium,
    marginBottom: 4,
  },
  title: { ...typography.h1 },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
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
  },
  pressed: { opacity: 0.85 },
});
