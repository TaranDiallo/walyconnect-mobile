import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as Location from "expo-location";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { useAuth } from "@/core/auth";
import type { OnboardingStackParamList } from "@/core/navigation/types";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { AppButton } from "@/shared/components/AppButton";
import { BackButton } from "@/shared/components/BackButton";
import { CityPickerField } from "@/shared/components/CityPickerField";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

const isValidEmailOrEmpty = (v: string) => {
  const t = v.trim();
  return t === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
};

const schema = z.object({
  fullName: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères"),
  city: z.string().trim().min(2, "Veuillez indiquer votre ville"),
  address: z.string().trim().optional(),
  email: z.string().refine(isValidEmailOrEmpty, "Adresse e-mail invalide"),
});

type Nav = NativeStackNavigationProp<OnboardingStackParamList>;

export function SignupClientScreen() {
  const navigation = useNavigation<Nav>();
  const { user, completeOnboarding } = useAuth();
  const colors = useColors();

  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLocate = async () => {
    setLocating(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Permission de localisation refusée.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const [place] = await Location.reverseGeocodeAsync(loc.coords);
      if (place) {
        // Fill city from geocode if not already set by user.
        if (place.city && !city) setCity(place.city);
        // Fill address from street-level parts.
        const parts = [place.street, place.district, place.subregion].filter(Boolean);
        if (parts.length > 0) setAddress(parts.slice(0, 2).join(", "));
      }
    } catch {
      setError("Impossible de déterminer votre position.");
    } finally {
      setLocating(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const validation = schema.safeParse({ fullName, city, address, email });
    if (!validation.success) {
      setError(validation.error.issues[0].message);
      return;
    }
    if (!hasSupabaseConfig || !supabase) {
      setError("Non disponible en mode démo.");
      return;
    }
    if (!user) return;

    setLoading(true);
    try {
      const { error: dbError } = await supabase
        .from("profiles")
        .update({
          full_name: validation.data.fullName,
          account_type: "client",
          phone: user.phone ?? null,
          city: validation.data.city,
          address: validation.data.address?.trim() || null,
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

  const locateButton = (
    <Pressable
      onPress={handleLocate}
      disabled={locating}
      style={[styles.locateBtn, { borderColor: colors.primary }]}
      hitSlop={4}
    >
      {locating ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <>
          <Ionicons name="locate-outline" size={13} color={colors.primary} />
          <Text style={[styles.locateBtnText, { color: colors.primary }]}>{"Me localiser"}</Text>
        </>
      )}
    </Pressable>
  );

  return (
    <Screen contentStyle={styles.screen}>
      <BackButton onPress={() => navigation.goBack()} style={styles.back} />

      <Text style={[styles.title, { color: colors.text }]}>{"Complétez\nvotre profil"}</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {"Ces informations apparaîtront sur votre fiche. Vous pourrez les modifier à tout moment."}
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
        <CityPickerField
          label="Ville"
          value={city}
          onChange={setCity}
        />
        <Input
          label="Adresse"
          labelHint="Optionnel"
          leftIcon="location-outline"
          value={address}
          onChangeText={setAddress}
          placeholder="Saisissez votre adresse"
          autoCapitalize="words"
          rightElement={locateButton}
        />
        <Input
          label="Email"
          labelHint="Optionnel"
          leftIcon="mail-outline"
          value={email}
          onChangeText={setEmail}
          placeholder="vous@exemple.com"
          keyboardType="email-address"
          autoCapitalize="none"
          textContentType="emailAddress"
        />
      </View>

      {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}

      <View style={styles.spacer} />

      <AppButton
        label="Terminer l'inscription"
        onPress={handleSubmit}
        loading={loading}
        style={styles.cta}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  back: { marginBottom: spacing.xxxl },
  title: {
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.body,
    marginBottom: spacing.xxxl,
  },
  form: { gap: spacing.lg },
  locateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    marginRight: spacing.md,
    minWidth: 100,
    justifyContent: "center",
  },
  locateBtnText: {
    ...typography.captionStrong,
  },
  spacer: { flex: 1 },
  errorText: { ...typography.caption, textAlign: "center", marginTop: spacing.md },
  cta: { borderRadius: radii.xl },
});
