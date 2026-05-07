import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { useAuth } from "@/core/auth";
import type { OnboardingStackParamList } from "@/core/navigation/types";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

const isValidEmailOrEmpty = (v: string) => {
  const t = v.trim();
  return t === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
};

const signupWorkerSchema = z.object({
  fullName: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères"),
  trade: z.string().trim().min(2, "La spécialité doit contenir au moins 2 caractères"),
  city: z.string().trim().min(2, "Veuillez indiquer votre ville"),
  email: z.string().refine(isValidEmailOrEmpty, "Adresse e-mail invalide"),
});

type Nav = NativeStackNavigationProp<OnboardingStackParamList>;

export function SignupWorkerScreen() {
  const navigation = useNavigation<Nav>();
  const { user, markOnboardingComplete } = useAuth();
  const [fullName, setFullName] = useState("");
  const [trade, setTrade] = useState("");
  const [city, setCity] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError(null);

    const validation = signupWorkerSchema.safeParse({ fullName, trade, city, email });
    if (!validation.success) {
      const firstError = validation.error.issues[0];
      setError(firstError?.message || "Erreur de validation");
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
          full_name: validation.data.fullName,
          account_type: "worker",
          phone: user.phone ?? null,
          city: validation.data.city,
          email: validation.data.email?.trim() || null,
          onboarding_complete: true,
        })
        .eq("user_id", user.id);
      if (profileError) throw profileError;

      const { error: wpError } = await supabase.from("worker_profiles").upsert(
        {
          user_id: user.id,
          headline: validation.data.trade,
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

      <Text style={styles.title}>{"Mon profil prestataire"}</Text>
      <Text style={styles.subtitle}>
        {"Ces informations aident les clients à vous trouver et à vous contacter."}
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
          label="Votre spécialité"
          leftIcon="construct-outline"
          value={trade}
          onChangeText={setTrade}
          placeholder="Ex: Plombier, Électricien, Menuisier…"
          autoCapitalize="words"
        />
        <Input
          label="Ville"
          leftIcon="location-outline"
          value={city}
          onChangeText={setCity}
          placeholder="Ex: Conakry"
          autoCapitalize="words"
        />
        <Input
          label="Adresse e-mail (facultatif)"
          leftIcon="mail-outline"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          textContentType="emailAddress"
        />
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <AppButton
        label="Créer mon compte"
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
