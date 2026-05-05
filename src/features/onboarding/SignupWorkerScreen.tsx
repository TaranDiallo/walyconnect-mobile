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

export function SignupWorkerScreen() {
  const navigation = useNavigation<Nav>();
  const { user, markOnboardingComplete } = useAuth();
  const [fullName, setFullName] = useState("");
  const [trade, setTrade] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (!fullName.trim() || !trade.trim()) {
      setError("Tous les champs sont obligatoires.");
      return;
    }
    if (!hasSupabaseConfig || !supabase) {
      setError("Non disponible en mode démo.");
      return;
    }
    if (!user) {
      console.error("[SignupWorkerScreen] handleSubmit called with no authenticated user");
      return;
    }
    setLoading(true);
    try {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          account_type: "worker",
          phone: user.phone ?? null,
          onboarding_complete: true,
        })
        .eq("user_id", user.id);
      if (profileError) throw profileError;

      const { error: wpError } = await supabase.from("worker_profiles").upsert(
        {
          user_id: user.id,
          headline: trade.trim(),
          is_available: false,
          verification_status: "pending",
        },
        { onConflict: "user_id" }
      );
      if (wpError) console.warn("[SignupWorkerScreen] worker_profiles upsert:", wpError.message);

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

      <Text style={styles.title}>{"Devenir artisan"}</Text>
      <Text style={styles.subtitle}>
        {"Rejoignez notre réseau d'artisans et recevez des demandes près de vous."}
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
        <Input
          label={"Votre spécialité"}
          leftIcon="construct-outline"
          value={trade}
          onChangeText={setTrade}
          placeholder={"Ex: Plombier, Électricien, Menuisier…"}
          autoCapitalize="words"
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
