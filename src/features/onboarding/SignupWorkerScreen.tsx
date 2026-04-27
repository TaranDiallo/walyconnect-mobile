import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSignUp } from "@/core/auth";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = NativeStackScreenProps<AuthStackParamList, "SignupWorker">;
type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function SignupWorkerScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Props["route"]>();
  const { mutateAsync: signUp, isPending } = useSignUp();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSignup = async () => {
    setError(null);
    if (!fullName.trim() || !phone.trim() || !specialty.trim() || !email.trim() || !password) {
      setError("Tous les champs sont obligatoires.");
      return;
    }
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    try {
      await signUp({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        phone: phone.trim(),
        accountType: route.params.role,
        specialty: specialty.trim(),
      });
      // AuthProvider onAuthStateChange updates session → RootNavigator shows app
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de l'inscription.");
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
          label="Numéro de téléphone"
          leftIcon="call-outline"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
        />
        <Input
          label={"Votre spécialité"}
          leftIcon="construct-outline"
          value={specialty}
          onChangeText={setSpecialty}
          placeholder={"Ex: Plombier, Électricien, Menuisier…"}
          autoCapitalize="words"
        />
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
          textContentType="newPassword"
        />
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <AppButton
        label={"Créer mon compte"}
        onPress={handleSignup}
        loading={isPending}
        style={styles.cta}
      />

      <View style={styles.footer}>
        <Text style={styles.footerText}>{"Déjà un compte ? "}</Text>
        <Pressable onPress={() => navigation.navigate("Login")} hitSlop={8}>
          <Text style={styles.footerLink}>Se connecter</Text>
        </Pressable>
      </View>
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
  errorText: { ...typography.caption, color: colors.danger, textAlign: "center", marginBottom: spacing.md },
  cta: { marginBottom: spacing.xl },
  footer: { flexDirection: "row", justifyContent: "center" },
  footerText: { ...typography.body, color: colors.textSecondary },
  footerLink: { ...typography.bodyMedium, color: colors.primary },
});
