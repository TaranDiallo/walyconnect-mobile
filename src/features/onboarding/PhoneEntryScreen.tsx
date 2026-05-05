import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRequestOtp } from "@/core/auth/useRequestOtp";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function PhoneEntryScreen() {
  const navigation = useNavigation<Nav>();
  const [digits, setDigits] = useState("");
  const requestOtp = useRequestOtp();

  const handleSend = () => {
    const phone = `+224${digits}`;
    requestOtp.mutate(
      { phone },
      { onSuccess: () => navigation.navigate("OtpVerify", { phone }) }
    );
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Text style={styles.title}>{"Mon numéro"}</Text>
      <Text style={styles.subtitle}>
        {"Entrez votre numéro pour recevoir un code de vérification par SMS."}
      </Text>

      <Text style={styles.label}>{"Numéro de téléphone"}</Text>
      <View style={styles.phoneRow}>
        <View style={styles.prefix}>
          <Text style={styles.prefixText}>{"🇬🇳 +224"}</Text>
        </View>
        <View style={styles.divider} />
        <TextInput
          style={styles.digitInput}
          value={digits}
          onChangeText={(t) => setDigits(t.replace(/\D/g, ""))}
          keyboardType="phone-pad"
          maxLength={9}
          placeholder="6XX XXX XXX"
          placeholderTextColor={colors.textTertiary}
          autoFocus
        />
      </View>

      {requestOtp.error ? (
        <Text style={styles.errorText}>{requestOtp.error.message}</Text>
      ) : null}

      <AppButton
        label="Recevoir le code"
        onPress={handleSend}
        loading={requestOtp.isPending}
        disabled={digits.length < 9}
        style={styles.cta}
      />

      <Text style={styles.hint}>{"Un SMS vous sera envoyé via Nimba SMS"}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxl },
  backText: { ...typography.body, color: colors.primary },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  phoneRow: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.xl,
  },
  prefix: { paddingHorizontal: spacing.md },
  prefixText: { ...typography.body, color: colors.text },
  divider: { width: 1, height: 24, backgroundColor: colors.border, marginRight: spacing.md },
  digitInput: {
    flex: 1,
    paddingRight: spacing.lg,
    ...typography.body,
    color: colors.text,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginBottom: spacing.lg },
  hint: { ...typography.caption, color: colors.textTertiary, textAlign: "center" },
});
