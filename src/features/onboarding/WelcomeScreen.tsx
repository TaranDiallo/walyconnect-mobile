import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/core/auth/AuthProvider";
import type { RootStackParamList } from "@/core/navigation/types";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function WelcomeScreen() {
  const navigation = useNavigation<Nav>();
  const { setDemoRole } = useAuth();

  const enterAs = (role: "client" | "worker") => {
    setDemoRole(role);
  };

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      {/* Brand */}
      <View style={styles.brandRow}>
        <Image
          source={require("../../../assets/logos/walyConnect_logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Services à domicile,{"\n"}sans friction.</Text>
        <Text style={styles.heroSub}>
          Trouvez un artisan disponible près de vous, suivez son arrivée, validez quand c'est fait.
        </Text>
      </View>

      {/* Role cards */}
      <View style={styles.roles}>
        <RoleCard
          icon="search-outline"
          title="Je cherche un service"
          subtitle="Client · Créer une demande"
          onPress={() => enterAs("client")}
          accent
        />
        <RoleCard
          icon="construct-outline"
          title="Je propose mes services"
          subtitle="Artisan · Recevoir des demandes"
          onPress={() => enterAs("worker")}
        />
      </View>

      {/* Legal note */}
      <Text style={styles.legal}>
        En continuant, vous acceptez les conditions d'utilisation.
      </Text>
    </Screen>
  );
}

type RoleCardProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  accent?: boolean;
};

function RoleCard({ icon, title, subtitle, onPress, accent }: RoleCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.roleCard,
        accent && styles.roleCardAccent,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
    >
      <View style={[styles.roleIcon, accent && styles.roleIconAccent]}>
        <Ionicons name={icon} size={22} color={accent ? colors.white : colors.primary} />
      </View>
      <View style={styles.roleCopy}>
        <Text style={[styles.roleTitle, accent && styles.roleTitleAccent]}>{title}</Text>
        <Text style={[styles.roleSub, accent && styles.roleSubAccent]}>{subtitle}</Text>
      </View>
      <Ionicons
        name="arrow-forward"
        size={18}
        color={accent ? "rgba(255,255,255,0.7)" : colors.textTertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: spacing.xxl,
    justifyContent: "space-between",
  },
  brandRow: {
    marginBottom: spacing.huge,
  },
  logo: {
    width: 176,
    height: 40,
  },
  hero: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: spacing.xxxl,
  },
  heroTitle: {
    ...typography.display,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  heroSub: {
    ...typography.bodyLarge,
    color: colors.textSecondary,
    lineHeight: 26,
  },
  roles: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  roleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  roleCardAccent: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    ...shadows.md,
  },
  roleIcon: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.primarySubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  roleIconAccent: {
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  roleCopy: { flex: 1 },
  roleTitle: {
    ...typography.h3,
    color: colors.text,
  },
  roleTitleAccent: {
    color: colors.white,
  },
  roleSub: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 3,
  },
  roleSubAccent: {
    color: "rgba(255,255,255,0.75)",
  },
  legal: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
});
