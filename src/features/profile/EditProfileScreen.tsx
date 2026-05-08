import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useAvatarUpload } from "@/features/profile/hooks/useAvatarUpload";
import { useProfile, useUpdateProfile } from "@/features/profile/hooks/useProfile";
import { AppButton } from "@/shared/components/AppButton";
import { Avatar } from "@/shared/components/Avatar";
import { BackButton } from "@/shared/components/BackButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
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
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header fixe ───────────────────────────── */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <BackButton onPress={() => navigation.goBack()} />
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Mon compte</Text>
          <Text style={[styles.headerSub, { color: colors.textTertiary }]}>Informations personnelles.</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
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
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCenter: { flex: 1 },
  headerTitle: { ...typography.h3 },
  headerSub: { ...typography.caption, marginTop: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingVertical: spacing.lg },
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
