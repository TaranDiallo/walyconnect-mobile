import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRequestOtp } from "@/core/auth/useRequestOtp";
import { useVerifyOtp } from "@/core/auth/useVerifyOtp";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { BackButton } from "@/shared/components/BackButton";
import { Screen } from "@/shared/components/Screen";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = NativeStackScreenProps<AuthStackParamList, "OtpVerify">;
type Nav = NativeStackNavigationProp<AuthStackParamList>;

const RESEND_DELAY = 60;

export function OtpVerifyScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Props["route"]>();
  const { phone } = route.params;
  const colors = useColors();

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

  useEffect(() => {
    if (isComplete && !verifyOtp.isPending && !verifyOtp.isSuccess) {
      verifyOtp.mutate({ phone, token: otp });
    }
  }, [otp]);

  const handleVerify = () => {
    if (!isComplete) return;
    verifyOtp.mutate({ phone, token: otp });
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
    <Screen scroll={false} contentStyle={styles.screen}>
      <BackButton onPress={() => navigation.goBack()} style={styles.back} />

      <View style={styles.content}>
        <Image
          source={require("../../../assets/logos/walyConnect_logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={[styles.title, { color: colors.text }]}>{"Vérification"}</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {"Code envoyé au "}
          <Text style={[styles.phone, { color: colors.text }]}>{maskedPhone}</Text>
        </Text>

        <View style={styles.otpRow}>
          {digits.map((digit, i) => (
            <TextInput
              key={i}
              ref={(el) => {
                inputs.current[i] = el;
              }}
              style={[
                styles.otpBox,
                { borderColor: colors.border, backgroundColor: colors.surface, color: colors.text },
                digit ? { borderColor: colors.primary, backgroundColor: colors.primarySubtle } : null,
              ]}
              value={digit}
              onChangeText={(t) => handleChange(t, i)}
              onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, i)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
            />
          ))}
        </View>

        {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}

        <AppButton
          label="Vérifier"
          onPress={handleVerify}
          loading={verifyOtp.isPending}
          disabled={!isComplete}
          style={styles.cta}
        />

        <View style={styles.resendRow}>
          {secondsLeft > 0 ? (
            <Text style={[styles.resendHint, { color: colors.textTertiary }]}>
              {"Renvoyer le code dans "}
              <Text style={[styles.resendTimer, { color: colors.primary }]}>{secondsLeft}s</Text>
            </Text>
          ) : (
            <Pressable onPress={handleResend} hitSlop={8} disabled={requestOtp.isPending}>
              <Text style={[styles.resendLink, { color: colors.primary }, requestOtp.isPending && styles.disabled]}>
                {"Renvoyer le code"}
              </Text>
            </Pressable>
          )}
        </View>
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
  subtitle: { ...typography.body, marginBottom: spacing.xxxl },
  phone: { ...typography.bodyMedium },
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
    textAlign: "center",
    ...typography.h2,
  },
  errorText: { ...typography.caption, textAlign: "center", marginBottom: spacing.md },
  cta: { marginBottom: spacing.xl },
  resendRow: { alignItems: "center" },
  resendHint: { ...typography.caption },
  resendTimer: { ...typography.captionStrong },
  resendLink: { ...typography.body },
  disabled: { opacity: 0.5 },
});
