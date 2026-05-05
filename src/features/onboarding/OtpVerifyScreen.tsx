import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRequestOtp } from "@/core/auth/useRequestOtp";
import { useVerifyOtp } from "@/core/auth/useVerifyOtp";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = NativeStackScreenProps<AuthStackParamList, "OtpVerify">;
type Nav = NativeStackNavigationProp<AuthStackParamList>;

const RESEND_DELAY = 60;

export function OtpVerifyScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Props["route"]>();
  const { phone } = route.params;

  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_DELAY);
  const inputs = useRef<(TextInput | null)[]>([]);
  const digitsRef = useRef(digits);
  digitsRef.current = digits;

  const requestOtp = useRequestOtp();
  const verifyOtp = useVerifyOtp();

  useEffect(() => {
    if (secondsLeft === 0) return;
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft]);

  const handleChange = useCallback((text: string, index: number) => {
    const digit = text.replace(/\D/g, "").slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < 5) inputs.current[index + 1]?.focus();
  }, []);

  const handleKeyPress = useCallback((key: string, index: number) => {
    if (key === "Backspace" && !digitsRef.current[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  }, []);

  const otp = digits.join("");
  const isComplete = otp.length === 6;

  const handleVerify = () => {
    if (!isComplete) return;
    verifyOtp.mutate({ phone, token: otp });
    // On success: AuthProvider.onAuthStateChange fires → session set →
    // profile fetched → RootNavigator re-renders to OnboardingStack or tabs.
  };

  const handleResend = () => {
    setDigits(["", "", "", "", "", ""]);
    setSecondsLeft(RESEND_DELAY);
    verifyOtp.reset();
    requestOtp.mutate({ phone });
    inputs.current[0]?.focus();
  };

  const maskedPhone = phone.replace(/(\+224)(\d{3})(\d+)/, "$1 $2 ***");
  const error = verifyOtp.error?.message ?? requestOtp.error?.message ?? null;

  return (
    <Screen contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Text style={styles.title}>{"Vérification"}</Text>
      <Text style={styles.subtitle}>
        {"Code envoyé au "}
        <Text style={styles.phone}>{maskedPhone}</Text>
      </Text>

      <View style={styles.otpRow}>
        {digits.map((digit, i) => (
          <TextInput
            key={i}
            ref={(el) => {
              inputs.current[i] = el;
            }}
            style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
            value={digit}
            onChangeText={(t) => handleChange(t, i)}
            onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, i)}
            keyboardType="number-pad"
            maxLength={1}
            selectTextOnFocus
          />
        ))}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <AppButton
        label="Vérifier"
        onPress={handleVerify}
        loading={verifyOtp.isPending}
        disabled={!isComplete}
        style={styles.cta}
      />

      <View style={styles.resendRow}>
        {secondsLeft > 0 ? (
          <Text style={styles.resendHint}>
            {"Renvoyer le code dans "}
            <Text style={styles.resendTimer}>{secondsLeft}s</Text>
          </Text>
        ) : (
          <Pressable onPress={handleResend} hitSlop={8} disabled={requestOtp.isPending}>
            <Text style={[styles.resendLink, requestOtp.isPending && styles.disabled]}>
              {"Renvoyer le code"}
            </Text>
          </Pressable>
        )}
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
  phone: { ...typography.bodyMedium, color: colors.text },
  otpRow: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    marginBottom: spacing.xl,
  },
  otpBox: {
    width: 44,
    height: 52,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    textAlign: "center",
    ...typography.h2,
    color: colors.text,
  },
  otpBoxFilled: { borderColor: colors.primary, backgroundColor: colors.primarySubtle },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginBottom: spacing.xl },
  resendRow: { alignItems: "center" },
  resendHint: { ...typography.caption, color: colors.textTertiary },
  resendTimer: { ...typography.captionStrong, color: colors.primary },
  resendLink: { ...typography.body, color: colors.primary },
  disabled: { opacity: 0.5 },
});
