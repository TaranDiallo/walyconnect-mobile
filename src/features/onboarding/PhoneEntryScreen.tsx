import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Image, StyleSheet, Text, TextInput, View } from "react-native";
import { z } from "zod";
import { useRequestOtp } from "@/core/auth/useRequestOtp";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { BackButton } from "@/shared/components/BackButton";
import { Screen } from "@/shared/components/Screen";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

const phoneSchema = z.string()
  .regex(/^\d{9}$/, "Le numéro doit contenir exactement 9 chiffres (ex : 6XX XX XX XX)");

type Nav = NativeStackNavigationProp<AuthStackParamList>;

// "622930024" → "622 93 00 24"
function formatPhone(raw: string): string {
  if (raw.length <= 3) return raw;
  if (raw.length <= 5) return `${raw.slice(0, 3)} ${raw.slice(3)}`;
  if (raw.length <= 7) return `${raw.slice(0, 3)} ${raw.slice(3, 5)} ${raw.slice(5)}`;
  return `${raw.slice(0, 3)} ${raw.slice(3, 5)} ${raw.slice(5, 7)} ${raw.slice(7)}`;
}

export function PhoneEntryScreen() {
  const navigation = useNavigation<Nav>();
  const colors = useColors();
  const [digits, setDigits] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const requestOtp = useRequestOtp();

  const handleSend = () => {
    setValidationError(null);
    const result = phoneSchema.safeParse(digits);
    if (!result.success) {
      setValidationError(result.error.issues[0].message);
      return;
    }
    const phone = `+224${digits}`;
    requestOtp.mutate(
      { phone },
      { onSuccess: () => navigation.navigate("OtpVerify", { phone }) }
    );
  };

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <BackButton onPress={() => navigation.goBack()} style={styles.back} />

      <View style={styles.content}>
        <Image
          source={require("../../../assets/logos/walyConnect_logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={[styles.title, { color: colors.text }]}>{"Mon numéro"}</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {"Entrez votre numéro pour recevoir un code de vérification par SMS."}
        </Text>

        <View style={[styles.phoneRow, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <View style={styles.prefix}>
            <Text style={[styles.prefixText, { color: colors.text }]}>{"+224"}</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <TextInput
            style={[styles.digitInput, { color: colors.text }]}
            value={formatPhone(digits)}
            onChangeText={(t) => setDigits(t.replace(/\D/g, "").slice(0, 9))}
            keyboardType="phone-pad"
            maxLength={12}
            placeholder="6XX XX XX XX"
            placeholderTextColor={colors.textTertiary}
          />
        </View>

        {(validationError ?? requestOtp.error?.message) ? (
          <Text style={[styles.errorText, { color: colors.danger }]}>{validationError ?? requestOtp.error?.message}</Text>
        ) : null}

        <AppButton
          label="Continuer"
          onPress={handleSend}
          loading={requestOtp.isPending}
          disabled={digits.length < 9}
          style={styles.cta}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxl },
  content: { flex: 1, justifyContent: "center" },
  logo: { width: 200, height: 48, alignSelf: "center", marginBottom: spacing.xxl },
  title: { ...typography.title, marginBottom: spacing.sm },
  subtitle: { ...typography.body, marginBottom: spacing.xl },
  phoneRow: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.md,
    borderWidth: 1,
    alignSelf: "stretch",
    marginBottom: spacing.md,
  },
  prefix: { paddingHorizontal: spacing.md },
  prefixText: { ...typography.body },
  divider: { width: 1, height: 24, marginRight: spacing.md },
  digitInput: {
    flex: 1,
    paddingRight: spacing.lg,
    ...typography.body,
  },
  errorText: { ...typography.caption, textAlign: "center", marginBottom: spacing.sm },
  cta: { marginBottom: spacing.lg },
});
