import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import type { RootStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function ResetPasswordScreen() {
  const navigation = useNavigation<Nav>();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReset = async () => {
    setError(null);
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirm) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    if (!hasSupabaseConfig || !supabase) {
      setError("Non disponible en mode démo.");
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    navigation.goBack();
  };

  return (
    <Screen contentStyle={styles.screen}>
      <View style={styles.closeRow}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.closeText}>{"✕"}</Text>
        </Pressable>
      </View>

      <Image
        source={require("../../../assets/logos/walyConnect_logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />

      <Text style={styles.title}>Nouveau mot de passe</Text>
      <Text style={styles.subtitle}>{"Choisissez un mot de passe sécurisé pour votre compte."}</Text>

      <View style={styles.form}>
        <Input
          label="Nouveau mot de passe"
          leftIcon="lock-closed-outline"
          secureToggle
          value={password}
          onChangeText={setPassword}
          textContentType="newPassword"
        />
        <Input
          label="Confirmer le mot de passe"
          leftIcon="lock-closed-outline"
          secureToggle
          value={confirm}
          onChangeText={setConfirm}
          textContentType="newPassword"
          error={error ?? undefined}
        />
      </View>

      <AppButton
        label="Enregistrer"
        onPress={handleReset}
        loading={loading}
        style={styles.cta}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  closeRow: { alignItems: "flex-end", marginBottom: spacing.lg },
  closeText: { ...typography.body, color: colors.textSecondary },
  logo: { width: 140, height: 32, marginBottom: spacing.xxl },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  cta: { marginBottom: spacing.xl },
});
