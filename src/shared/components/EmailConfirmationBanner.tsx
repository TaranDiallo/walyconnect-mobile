import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/core/auth/AuthProvider";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

export function EmailConfirmationBanner() {
  const { emailConfirmed, user, resendConfirmationEmail } = useAuth();

  if (emailConfirmed || !user) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.text} numberOfLines={1}>
        {"Confirmez "}
        <Text style={styles.email}>{user.email}</Text>
      </Text>
      <Pressable
        onPress={() => resendConfirmationEmail().catch(() => {})}
        hitSlop={8}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Text style={styles.link}>Renvoyer →</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.warningSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.warning,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  text: { ...typography.caption, color: colors.warningText, flex: 1 },
  email: { fontWeight: "600" },
  link: { ...typography.captionStrong, color: colors.warning },
});
