import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Image, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/core/auth";
import type { AuthStackParamList } from "@/core/navigation/types";
import { hasSupabaseConfig } from "@/core/supabase/client";
import { AppButton } from "@/shared/components/AppButton";
import { Screen } from "@/shared/components/Screen";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function WelcomeScreen() {
  const navigation = useNavigation<Nav>();
  const { setDemoRole } = useAuth();
  const colors = useColors();

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.screen}>
      <View style={styles.hero}>
        <Image
          source={require("../../../assets/logos/walyConnect_logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={[styles.heroTitle, { color: colors.text }]}>{"Services à domicile,\nsans friction."}</Text>
        <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
          {"Trouvez un artisan disponible près de vous, suivez son arrivée, validez quand c'est fait."}
        </Text>
        <View style={styles.actions}>
          {hasSupabaseConfig ? (
            <AppButton
              label="Commencer"
              onPress={() => navigation.navigate("PhoneEntry")}
            />
          ) : (
            <>
              <Text style={[styles.demoNote, { color: colors.textTertiary }]}>Mode démo — choisissez un rôle</Text>
              <AppButton label="Entrer comme client" onPress={() => setDemoRole("client")} />
              <AppButton
                label="Entrer comme artisan"
                variant="outline"
                onPress={() => setDemoRole("worker")}
              />
            </>
          )}
          <Text style={[styles.legal, { color: colors.textTertiary }]}>
            {"En continuant, vous acceptez les conditions d'utilisation."}
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  hero: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  logo: { width: 240, height: 56, marginBottom: spacing.xxxl },
  heroTitle: {
    ...typography.display,
    marginBottom: spacing.lg,
    alignSelf: "stretch",
  },
  heroSub: {
    ...typography.bodyLarge,
    marginBottom: spacing.xl,
    alignSelf: "stretch",
  },
  actions: { gap: spacing.md, alignSelf: "stretch" },
  demoNote: {
    ...typography.caption,
    textAlign: "center",
    marginBottom: spacing.xs,
  },
  legal: {
    ...typography.caption,
    textAlign: "center",
    marginTop: spacing.sm,
  },
});
