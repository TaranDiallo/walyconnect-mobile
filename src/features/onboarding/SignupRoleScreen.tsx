import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { OnboardingStackParamList } from "@/core/navigation/types";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { shadows } from "@/shared/theme/shadows";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<OnboardingStackParamList>;

export function SignupRoleScreen() {
  const navigation = useNavigation<Nav>();

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Text style={styles.title}>{"Je suis…"}</Text>
      <Text style={styles.subtitle}>
        {"Choisissez votre profil pour personnaliser l'expérience."}
      </Text>

      <View style={styles.cards}>
        <RoleCard
          icon="search-outline"
          title="Client"
          description={"Je cherche un artisan\npour effectuer un service."}
          onPress={() => navigation.navigate("SignupClient", { role: "client" })}
          accent
        />
        <RoleCard
          icon="construct-outline"
          title="Artisan"
          description={"Je propose mes services\net reçois des demandes."}
          onPress={() => navigation.navigate("SignupWorker", { role: "worker" })}
        />
      </View>
    </Screen>
  );
}

type RoleCardProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  onPress: () => void;
  accent?: boolean;
};

function RoleCard({ icon, title, description, onPress, accent }: RoleCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        accent && styles.cardAccent,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
    >
      <View style={[styles.iconBox, accent && styles.iconBoxAccent]}>
        <Ionicons name={icon} size={28} color={accent ? colors.white : colors.primary} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.cardTitle, accent && styles.cardTitleAccent]}>{title}</Text>
        <Text style={[styles.cardDesc, accent && styles.cardDescAccent]}>{description}</Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={20}
        color={accent ? "rgba(255,255,255,0.7)" : colors.textTertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxxl },
  backText: { ...typography.body, color: colors.primary },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  cards: { gap: spacing.md },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  cardAccent: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    ...shadows.md,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    backgroundColor: colors.primarySubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBoxAccent: { backgroundColor: "rgba(255,255,255,0.2)" },
  copy: { flex: 1 },
  cardTitle: { ...typography.h2, color: colors.text, marginBottom: 4 },
  cardTitleAccent: { color: colors.white },
  cardDesc: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  cardDescAccent: { color: "rgba(255,255,255,0.75)" },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
});
