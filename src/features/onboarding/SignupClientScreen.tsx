import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { useAuth } from "@/core/auth";
import type { OnboardingStackParamList } from "@/core/navigation/types";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { AppButton } from "@/shared/components/AppButton";
import { BackButton } from "@/shared/components/BackButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

const isValidEmailOrEmpty = (v: string) => {
  const t = v.trim();
  return t === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
};

const signupClientSchema = z.object({
  fullName: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères"),
  neighborhood: z.string().trim().optional(),
  city: z.string().trim().optional(),
  email: z.string().refine(isValidEmailOrEmpty, "Adresse e-mail invalide"),
});

type Nav = NativeStackNavigationProp<OnboardingStackParamList>;

export function SignupClientScreen() {
  const navigation = useNavigation<Nav>();
  const { user, completeOnboarding } = useAuth();
  const colors = useColors();
  const [fullName, setFullName] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError(null);

    const validation = signupClientSchema.safeParse({ fullName, neighborhood, city, email });
    if (!validation.success) {
      setError(validation.error.issues[0].message);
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

    const neighborhood_ = validation.data.neighborhood;
    const city_ = validation.data.city?.trim();
    const cityValue = neighborhood_ && city_
      ? `${neighborhood_}, ${city_}`
      : city_ || neighborhood_ || null;

    setLoading(true);
    try {
      const { error: dbError } = await supabase
        .from("profiles")
        .update({
          full_name: validation.data.fullName,
          account_type: "client",
          phone: user.phone ?? null,
          city: cityValue,
          email: validation.data.email?.trim() || null,
          onboarding_complete: true,
        })
        .eq("user_id", user.id);
      if (dbError) throw dbError;
      completeOnboarding("client");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de la création du profil.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen contentStyle={styles.screen}>
      <BackButton onPress={() => navigation.goBack()} style={styles.back} />

      <Text style={[styles.title, { color: colors.text }]}>{"Mon profil client"}</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {"Quelques informations pour personnaliser votre expérience."}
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
          label="Quartier (facultatif)"
          leftIcon="location-outline"
          value={neighborhood}
          onChangeText={setNeighborhood}
          placeholder="Ex: Nongo, Kipé, Ratoma…"
          autoCapitalize="words"
        />
        <Input
          label="Ville (facultatif)"
          leftIcon="business-outline"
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

      {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}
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
  title: { ...typography.title, marginBottom: spacing.sm },
  subtitle: { ...typography.body, marginBottom: spacing.xxxl },
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  errorText: { ...typography.caption, textAlign: "center", marginBottom: spacing.md },
  cta: { marginBottom: spacing.xl },
});
