import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSignIn } from "@/core/auth";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function LoginScreen() {
  const navigation = useNavigation<Nav>();
  const { mutateAsync: signIn, isPending } = useSignIn();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Veuillez remplir tous les champs.");
      return;
    }
    try {
      await signIn({ email: email.trim(), password });
      // AuthProvider onAuthStateChange updates session → RootNavigator shows app
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Identifiants incorrects. Veuillez réessayer."
      );
    }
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

      <Text style={styles.title}>Bon retour</Text>
      <Text style={styles.subtitle}>{"Connectez-vous à votre compte WalyConnect."}</Text>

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
        <Input
          label="Mot de passe"
          leftIcon="lock-closed-outline"
          secureToggle
          value={password}
          onChangeText={setPassword}
          textContentType="password"
          error={error ?? undefined}
        />
      </View>

      <AppButton
        label="Se connecter"
        onPress={handleLogin}
        loading={isPending}
        style={styles.cta}
      />

      <Pressable
        onPress={() => navigation.navigate("ForgotPassword")}
        hitSlop={8}
        style={styles.forgotLink}
      >
        <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
      </Pressable>

      <View style={styles.footer}>
        <Text style={styles.footerText}>{"Pas encore de compte ? "}</Text>
        <Pressable onPress={() => navigation.navigate("SignupRole")} hitSlop={8}>
          <Text style={styles.footerLink}>{"S'inscrire"}</Text>
        </Pressable>
      </View>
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
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  cta: { marginBottom: spacing.xl },
  forgotLink: { alignItems: "flex-end", marginBottom: spacing.xl },
  forgotText: { ...typography.caption, color: colors.primary },
  footer: { flexDirection: "row", justifyContent: "center" },
  footerText: { ...typography.body, color: colors.textSecondary },
  footerLink: { ...typography.bodyMedium, color: colors.primary },
});
