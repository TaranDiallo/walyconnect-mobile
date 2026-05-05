import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/core/auth";
import type { OnboardingStackParamList } from "@/core/navigation/types";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<OnboardingStackParamList>;

export function SignupClientScreen() {
  const navigation = useNavigation<Nav>();
  const { user, markOnboardingComplete } = useAuth();
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (!fullName.trim()) {
      setError("Veuillez entrer votre nom complet.");
      return;
    }
    if (!hasSupabaseConfig || !supabase) {
      setError("Non disponible en mode démo.");
      return;
    }
    if (!user) {
      console.error("[SignupClientScreen] handleSubmit called with no authenticated user");
      return;
    }
    setLoading(true);
    try {
      const { error: dbError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          account_type: "client",
          phone: user.phone ?? null,
          onboarding_complete: true,
        })
        .eq("user_id", user.id);
      if (dbError) throw dbError;
      markOnboardingComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de la création du profil.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Text style={styles.title}>{"Créer un compte client"}</Text>
      <Text style={styles.subtitle}>
        {"Accédez à des artisans qualifiés près de chez vous."}
      </Text>

      <View style={styles.form}>
        <Input
          label="Nom complet"
          leftIcon="person-outline"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          textContentType="name"
        />
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <AppButton
        label={"Créer mon compte"}
        onPress={handleSubmit}
        loading={loading}
        style={styles.cta}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxl },
  backText: { ...typography.body, color: colors.primary },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginBottom: spacing.xl },
});
