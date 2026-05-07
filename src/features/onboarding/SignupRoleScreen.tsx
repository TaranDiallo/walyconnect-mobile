import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { OnboardingStackParamList } from "@/core/navigation/types";
import { Screen } from "@/shared/components/Screen";
import { BackButton } from "@/shared/components/BackButton";
import { useColors } from "@/shared/theme/ThemeContext";
import { shadows } from "@/shared/theme/shadows";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<OnboardingStackParamList>;

export function SignupRoleScreen() {
  const navigation = useNavigation<Nav>();
  const colors = useColors();

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <BackButton onPress={() => navigation.goBack()} style={styles.back} />

      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>{"Bienvenue !"}</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {"Comment souhaitez-vous utiliser WalyConnect ?"}
        </Text>

        <View style={styles.cards}>
          <RoleCard
            icon="search-outline"
            title="Client"
            description={"Je cherche un professionnel\npour effectuer un service."}
            onPress={() => navigation.navigate("SignupClient", { role: "client" })}
            accent
            colors={colors}
          />
          <RoleCard
            icon="briefcase-outline"
            title="Prestataire"
            description={"Je propose mes services\net reçois des missions."}
            onPress={() => navigation.navigate("SignupWorker", { role: "worker" })}
            colors={colors}
          />
        </View>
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
  colors: ReturnType<typeof useColors>;
};

function RoleCard({ icon, title, description, onPress, accent, colors }: RoleCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        accent && { backgroundColor: colors.primary, borderColor: colors.primary },
        accent && styles.cardAccent,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
    >
      <View style={[styles.iconBox, { backgroundColor: colors.primarySubtle }, accent && styles.iconBoxAccent]}>
        <Ionicons name={icon} size={28} color={accent ? colors.white : colors.primary} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.cardTitle, { color: colors.text }, accent && styles.cardTitleAccent]}>{title}</Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }, accent && styles.cardDescAccent]}>{description}</Text>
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
  back: { marginBottom: spacing.xxl },
  content: { flex: 1, justifyContent: "center" },
  title: { ...typography.title, marginBottom: spacing.sm },
  subtitle: { ...typography.body, marginBottom: spacing.xxxl },
  cards: { gap: spacing.md },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    borderRadius: radii.xl,
    padding: spacing.xl,
    borderWidth: 1,
    ...shadows.sm,
  },
  cardAccent: { ...shadows.md },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBoxAccent: { backgroundColor: "rgba(255,255,255,0.2)" },
  copy: { flex: 1 },
  cardTitle: { ...typography.h2, marginBottom: 4 },
  cardTitleAccent: { color: "#ffffff" },
  cardDesc: { ...typography.caption, lineHeight: 18 },
  cardDescAccent: { color: "rgba(255,255,255,0.75)" },
  pressed: { opacity: 0.85 },
});
