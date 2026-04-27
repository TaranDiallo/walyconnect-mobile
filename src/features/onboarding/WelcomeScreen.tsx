import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Image, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/core/auth";
import type { AuthStackParamList } from "@/core/navigation/types";
import { hasSupabaseConfig } from "@/core/supabase/client";
import { AppButton } from "@/shared/components/AppButton";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function WelcomeScreen() {
  const navigation = useNavigation<Nav>();
  const { setDemoRole } = useAuth();

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <View style={styles.brandRow}>
        <Image
          source={require("../../../assets/logos/walyConnect_logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      <View style={styles.hero}>
        <Text style={styles.heroTitle}>{"Services à domicile,\nsans friction."}</Text>
        <Text style={styles.heroSub}>
          {"Trouvez un artisan disponible près de vous, suivez son arrivée, validez quand c'est fait."}
        </Text>
      </View>

      <View style={styles.actions}>
        {hasSupabaseConfig ? (
          <>
            <AppButton label="Se connecter" onPress={() => navigation.navigate("Login")} />
            <AppButton
              label={"Créer un compte"}
              variant="outline"
              onPress={() => navigation.navigate("SignupRole")}
            />
          </>
        ) : (
          <>
            <Text style={styles.demoNote}>Mode démo — choisissez un rôle</Text>
            <AppButton label="Entrer comme client" onPress={() => setDemoRole("client")} />
            <AppButton
              label="Entrer comme artisan"
              variant="outline"
              onPress={() => setDemoRole("worker")}
            />
          </>
        )}
      </View>

      <Text style={styles.legal}>
        {"En continuant, vous acceptez les conditions d'utilisation."}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: spacing.xxl,
    justifyContent: "space-between",
  },
  brandRow: { marginBottom: spacing.huge },
  logo: { width: 176, height: 40 },
  hero: { flex: 1, justifyContent: "center", paddingBottom: spacing.xxxl },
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
  actions: { gap: spacing.md, marginBottom: spacing.xl },
  demoNote: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: "center",
    marginBottom: spacing.xs,
  },
  legal: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
});
