import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useUpdateWorkerProfile, useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

export function EditWorkerProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const colors = useColors();
  const { data: workerProfile } = useWorkerProfile();
  const updateWorkerProfile = useUpdateWorkerProfile();

  const [headline, setHeadline] = useState(workerProfile?.headline ?? "");
  const [bio, setBio] = useState(workerProfile?.bio ?? "");
  const [serviceRadius, setServiceRadius] = useState(
    workerProfile?.service_radius_km ? String(workerProfile.service_radius_km) : ""
  );
  const [minPrice, setMinPrice] = useState(
    workerProfile?.min_price ? String(workerProfile.min_price) : ""
  );

  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    try {
      const radius = Number.parseInt(serviceRadius, 10);
      const price = Number.parseInt(minPrice, 10);
      await updateWorkerProfile.mutateAsync({
        headline: headline.trim() || null,
        bio: bio.trim() || null,
        ...(Number.isNaN(radius) ? {} : { service_radius_km: radius }),
        ...(Number.isNaN(price) ? {} : { min_price: price }),
      });
      navigation.goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de la mise à jour.");
    }
  };

  return (
    <Screen contentStyle={styles.screen}>
      <ScreenHeader
        title="Profil métier"
        subtitle="Informations visibles par les clients."
        onBack={() => navigation.goBack()}
      />

      <View style={styles.form}>
        <Input
          label="Titre professionnel"
          leftIcon="briefcase-outline"
          value={headline}
          onChangeText={setHeadline}
          placeholder="Ex : Plombier professionnel"
          autoCapitalize="sentences"
        />
        <Input
          label="Biographie"
          leftIcon="document-text-outline"
          value={bio}
          onChangeText={setBio}
          placeholder="Décrivez votre expérience…"
          multiline
          numberOfLines={4}
          autoCapitalize="sentences"
        />
        <Input
          label="Rayon d'intervention (km)"
          leftIcon="navigate-outline"
          value={serviceRadius}
          onChangeText={setServiceRadius}
          keyboardType="numeric"
          placeholder="Ex : 8"
        />
        <Input
          label="Tarif minimum (GNF)"
          leftIcon="cash-outline"
          value={minPrice}
          onChangeText={setMinPrice}
          keyboardType="numeric"
          placeholder="Ex : 50000"
        />
      </View>

      {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}
      <AppButton
        label="Enregistrer"
        onPress={handleSave}
        loading={updateWorkerProfile.isPending}
        style={styles.cta}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  errorText: {
    ...typography.caption,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginBottom: spacing.xl },
});
