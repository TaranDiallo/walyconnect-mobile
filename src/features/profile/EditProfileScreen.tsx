import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useAvatarUpload } from "@/features/profile/hooks/useAvatarUpload";
import { useProfile, useUpdateProfile } from "@/features/profile/hooks/useProfile";
import { AppButton } from "@/shared/components/AppButton";
import { Avatar } from "@/shared/components/Avatar";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

export function EditProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const colors = useColors();

  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const uploadAvatar = useAvatarUpload();

  const [avatarUri, setAvatarUri] = useState<string | null>(profile?.avatar_url ?? null);
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [city, setCity] = useState(profile?.city ?? "");
  const [email, setEmail] = useState(profile?.email ?? "");
  const [error, setError] = useState<string | null>(null);

  const handleAvatarPress = async () => {
    const newUri = await uploadAvatar.mutateAsync();
    if (newUri) setAvatarUri(newUri);
  };

  const handleSave = async () => {
    setError(null);
    if (!fullName.trim()) {
      setError("Le nom complet est obligatoire.");
      return;
    }
    try {
      await updateProfile.mutateAsync({
        full_name: fullName.trim(),
        city: city.trim() || null,
        email: email.trim() || null,
      });
      navigation.goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de la mise à jour.");
    }
  };

  return (
    <Screen contentStyle={styles.screen}>
      <ScreenHeader
        title="Mon compte"
        subtitle="Informations personnelles."
        onBack={() => navigation.goBack()}
      />

      <Pressable style={styles.avatarWrapper} onPress={handleAvatarPress} disabled={uploadAvatar.isPending}>
        <Avatar name={profile?.full_name ?? "?"} uri={avatarUri} size={72} />
        <View style={[styles.cameraButton, { backgroundColor: colors.primary, borderColor: colors.background }]}>
          {uploadAvatar.isPending
            ? <ActivityIndicator size="small" color={colors.textInverse} />
            : <Ionicons name="camera" size={14} color={colors.textInverse} />
          }
        </View>
      </Pressable>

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
          label="Téléphone"
          leftIcon="call-outline"
          value={profile?.phone ?? "—"}
          editable={false}
        />
        <Input
          label="Ville"
          leftIcon="location-outline"
          value={city}
          onChangeText={setCity}
          placeholder="Ex: Conakry"
          autoCapitalize="words"
        />
        <Input
          label="Adresse e-mail"
          leftIcon="mail-outline"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          textContentType="emailAddress"
        />
      </View>

      {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}
      <AppButton
        label="Enregistrer"
        onPress={handleSave}
        loading={updateProfile.isPending}
        style={styles.cta}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  avatarWrapper: {
    alignSelf: "center",
    marginBottom: spacing.xxl,
  },
  cameraButton: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  errorText: {
    ...typography.caption,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginBottom: spacing.xl },
});
