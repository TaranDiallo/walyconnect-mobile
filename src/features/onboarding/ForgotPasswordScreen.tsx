import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function ForgotPasswordScreen() {
  const navigation = useNavigation<Nav>();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async () => {
    setError(null);
    if (!email.trim()) {
      setError("Veuillez entrer votre adresse email.");
      return;
    }
    if (!hasSupabaseConfig || !supabase) {
      setError("Non disponible en mode démo.");
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: "walyconnect://auth/reset",
    });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSent(true);
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Image
        source={require("../../../assets/logos/walyConnect_logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />

      {sent ? (
        <>
          <Text style={styles.title}>Vérifiez votre boîte</Text>
          <Text style={styles.subtitle}>
            {"Un lien de réinitialisation a été envoyé à "}
            <Text style={styles.emailText}>{email.trim()}</Text>
            {". Cliquez dessus pour choisir un nouveau mot de passe."}
          </Text>
          <AppButton
            label="Renvoyer l'email"
            variant="outline"
            onPress={handleSend}
            loading={loading}
            style={styles.cta}
          />
        </>
      ) : (
        <>
          <Text style={styles.title}>Mot de passe oublié</Text>
          <Text style={styles.subtitle}>
            {"Entrez votre email, nous vous enverrons un lien de réinitialisation."}
          </Text>
          <View style={styles.form}>
            <Input
              label="Email"
              leftIcon="mail-outline"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
          </View>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <AppButton
            label="Envoyer le lien"
            onPress={handleSend}
            loading={loading}
            style={styles.cta}
          />
        </>
      )}

      <Pressable onPress={() => navigation.navigate("Login")} hitSlop={8}>
        <Text style={styles.footerLink}>{"← Retour à la connexion"}</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxl },
  backText: { ...typography.body, color: colors.primary },
  logo: { width: 140, height: 32, marginBottom: spacing.xxl },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  emailText: { fontWeight: "600", color: colors.text },
  form: { marginBottom: spacing.xl },
  errorText: { ...typography.caption, color: colors.danger, textAlign: "center", marginBottom: spacing.md },
  cta: { marginBottom: spacing.xl },
  footerLink: { ...typography.bodyMedium, color: colors.primary, textAlign: "center" },
});
