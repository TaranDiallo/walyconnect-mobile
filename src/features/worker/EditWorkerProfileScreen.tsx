import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { RootStackParamList } from "@/core/navigation/types";
import { useAuth } from "@/core/auth/AuthProvider";
import { useAvatarUpload } from "@/features/profile/hooks/useAvatarUpload";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useIdDocumentUpload } from "@/features/worker/hooks/useIdDocumentUpload";
import { useUpdateWorkerProfile, useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { AppButton } from "@/shared/components/AppButton";
import { Avatar } from "@/shared/components/Avatar";
import { CityPickerField } from "@/shared/components/CityPickerField";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";
import { typography } from "@/shared/theme/typography";

type PaymentOption = { id: string; label: string; color: string };

const PAYMENT_OPTIONS: PaymentOption[] = [
  { id: "Orange Money", label: "Orange Money", color: "#FF6900" },
  { id: "Paycard",      label: "Paycard",      color: "#1A56DB" },
  { id: "Espèces",      label: "Espèces",      color: "#6B7280" },
];

export function EditWorkerProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const colors = useColors();
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const { data: workerProfile } = useWorkerProfile();
  const updateWorkerProfile = useUpdateWorkerProfile();
  const uploadAvatar = useAvatarUpload();
  const uploadIdDocument = useIdDocumentUpload();
  const [avatarUri, setAvatarUri] = useState<string | null>(
    profile?.avatar_url ?? null,
  );

  const handleAvatarPress = async () => {
    const newUri = await uploadAvatar.mutateAsync();
    if (newUri) setAvatarUri(newUri);
  };

  const handleIdUpload = async () => {
    await uploadIdDocument.mutateAsync();
  };

  const [headline, setHeadline] = useState(workerProfile?.headline ?? "");
  const [bio, setBio] = useState(workerProfile?.bio ?? "");
  const [baseCity, setBaseCity] = useState(workerProfile?.base_city ?? "");
  const [serviceRadius, setServiceRadius] = useState(
    workerProfile?.service_radius_km ? String(workerProfile.service_radius_km) : ""
  );
  const [minPrice, setMinPrice] = useState(
    workerProfile?.min_price ? String(workerProfile.min_price) : ""
  );
  const [paymentMethod, setPaymentMethod] = useState(workerProfile?.payment_method ?? "");
  const [paymentNumber, setPaymentNumber] = useState(workerProfile?.payment_number ?? "");
  const [paymentPickerVisible, setPaymentPickerVisible] = useState(false);

  const [services, setServices] = useState<string[]>(workerProfile?.services ?? []);
  const [serviceInput, setServiceInput] = useState("");
  const serviceInputRef = useRef<TextInput>(null);

  const [error, setError] = useState<string | null>(null);

  const selectedPayment = PAYMENT_OPTIONS.find((o) => o.id === paymentMethod) ?? null;

  const rawLoginPhone = (profile?.phone ?? user?.phone) ?? "";
  const loginPhoneDigits = rawLoginPhone.replace(/^\+/, "");
  const isLoginNumberPrefilled =
    paymentMethod === "Orange Money" &&
    !!rawLoginPhone &&
    paymentNumber.trim() === rawLoginPhone;

  const addService = () => {
    const trimmed = serviceInput.trim();
    if (trimmed && !services.includes(trimmed)) {
      setServices((prev) => [...prev, trimmed]);
    }
    setServiceInput("");
    serviceInputRef.current?.focus();
  };

  const removeService = (svc: string) => {
    setServices((prev) => prev.filter((s) => s !== svc));
  };

  const handleSave = async () => {
    setError(null);
    try {
      const radius = Number.parseInt(serviceRadius, 10);
      const price = Number.parseInt(minPrice, 10);
      await updateWorkerProfile.mutateAsync({
        headline: headline.trim() || null,
        bio: bio.trim() || null,
        base_city: baseCity.trim() || null,
        ...(Number.isNaN(radius) ? {} : { service_radius_km: radius }),
        ...(Number.isNaN(price) ? {} : { min_price: price }),
        payment_method: paymentMethod || null,
        payment_number: paymentNumber.trim() || null,
        services,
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
        titleAlign="left"
      />

      <ScrollView
        contentContainerStyle={styles.form}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Avatar */}
        <Pressable onPress={handleAvatarPress} style={styles.avatarWrap}>
          <Avatar
            name={profile?.full_name ?? ""}
            size={80}
            uri={avatarUri ?? undefined}
          />
          <View style={[styles.avatarEditBadge, { backgroundColor: colors.primary }]}>
            <Ionicons name="camera" size={14} color="#fff" />
          </View>
        </Pressable>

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

        {/* Zone */}
        <Text style={[styles.groupLabel, { color: colors.textTertiary }]}>Zone</Text>
        <CityPickerField
          label="Ville d'intervention"
          value={baseCity}
          onChange={setBaseCity}
        />
        <Input
          label="Rayon d'intervention (km)"
          leftIcon="navigate-outline"
          value={serviceRadius}
          onChangeText={setServiceRadius}
          keyboardType="numeric"
          placeholder="Ex : 8"
        />

        {/* Tarifs */}
        <Text style={[styles.groupLabel, { color: colors.textTertiary }]}>Tarifs</Text>
        <Input
          label="Tarif minimum (GNF)"
          leftIcon="cash-outline"
          value={minPrice}
          onChangeText={setMinPrice}
          keyboardType="numeric"
          placeholder="Ex : 50000"
        />

        {/* Mode de paiement — select */}
        <Text style={[styles.fieldLabel, { color: colors.text }]}>Mode de paiement</Text>
        <Pressable
          onPress={() => setPaymentPickerVisible(true)}
          style={[
            styles.selectField,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <Ionicons name="wallet-outline" size={18} color={selectedPayment ? colors.primary : colors.textTertiary} />
          <Text style={[
            styles.selectValue,
            { color: selectedPayment ? colors.text : colors.textTertiary },
          ]}>
            {selectedPayment?.label ?? "Choisir un mode de paiement"}
          </Text>
          <Ionicons name="chevron-down" size={16} color={colors.textTertiary} />
        </Pressable>

        {paymentMethod === "Orange Money" && (
          <>
            <Input
              label="Numéro Orange Money"
              leftIcon="phone-portrait-outline"
              value={paymentNumber}
              onChangeText={setPaymentNumber}
              keyboardType="phone-pad"
              placeholder="Ex : 224612345678"
            />
            {isLoginNumberPrefilled && (
              <View style={styles.warningRow}>
                <Ionicons name="information-circle-outline" size={14} color={colors.warning} />
                <Text style={[styles.warningText, { color: colors.warning }]}>
                  {"C'est votre numéro de connexion. Confirmez-le comme compte de réception."}
                </Text>
              </View>
            )}
          </>
        )}
        {paymentMethod === "Paycard" && (
          <Input
            label="Numéro Paycard"
            leftIcon="card-outline"
            value={paymentNumber}
            onChangeText={setPaymentNumber}
            keyboardType="phone-pad"
            placeholder="Ex : 1234567890123456"
          />
        )}

        {/* Services libres (tags) */}
        <Text style={[styles.fieldLabel, { color: colors.text }]}>Services proposés</Text>
        {services.length > 0 && (
          <View style={styles.tagRow}>
            {services.map((svc) => (
              <View key={svc} style={[styles.tag, { backgroundColor: colors.primarySubtle, borderColor: colors.primary }]}>
                <Text style={[styles.tagText, { color: colors.primary }]}>{svc}</Text>
                <Pressable onPress={() => removeService(svc)} hitSlop={8}>
                  <Ionicons name="close" size={14} color={colors.primary} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
        <View style={[styles.tagInputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <TextInput
            ref={serviceInputRef}
            style={[styles.tagInput, { color: colors.text }]}
            value={serviceInput}
            onChangeText={setServiceInput}
            placeholder="Ex : Réparation fuite, Installation douche…"
            placeholderTextColor={colors.textTertiary}
            autoCapitalize="sentences"
            returnKeyType="done"
            onSubmitEditing={addService}
            blurOnSubmit={false}
          />
          <Pressable
            onPress={addService}
            disabled={!serviceInput.trim()}
            style={[
              styles.tagAddBtn,
              { backgroundColor: serviceInput.trim() ? colors.primary : colors.border },
            ]}
          >
            <Ionicons name="add" size={18} color={colors.textInverse} />
          </Pressable>
        </View>

        {/* Pièce d'identité */}
        <View style={[styles.idSection, { borderColor: colors.border }]}>
          <Text style={[styles.idTitle, { color: colors.text }]}>
            {"Pièce d'identité"}
          </Text>
          {workerProfile?.identity_document_url ? (
            <View style={styles.idStatus}>
              <Ionicons
                name={workerProfile.verification_status === "verified" ? "checkmark-circle" : "time-outline"}
                size={16}
                color={workerProfile.verification_status === "verified" ? colors.success : colors.warning}
              />
              <Text style={[styles.idStatusText, {
                color: workerProfile.verification_status === "verified" ? colors.success : colors.warning
              }]}>
                {workerProfile.verification_status === "verified"
                  ? "Document vérifié"
                  : workerProfile.verification_status === "rejected"
                    ? "Document rejeté — à renouveler"
                    : "Document soumis · En attente de vérification"}
              </Text>
            </View>
          ) : (
            <AppButton
              label="Ajouter un document d'identité"
              variant="outline"
              loading={uploadIdDocument.isPending}
              onPress={handleIdUpload}
            />
          )}
        </View>

        {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}

        <AppButton
          label="Enregistrer"
          onPress={handleSave}
          loading={updateWorkerProfile.isPending}
        />
      </ScrollView>

      {/* Payment picker bottom sheet */}
      <Modal
        visible={paymentPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPaymentPickerVisible(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setPaymentPickerVisible(false)} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.kav}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
            <Text style={[styles.sheetTitle, { color: colors.text }]}>Mode de paiement</Text>

            {PAYMENT_OPTIONS.map((option, index) => {
              const selected = paymentMethod === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    if (option.id !== paymentMethod) {
                      setPaymentNumber(
                        option.id === "Orange Money" &&
                        (loginPhoneDigits.startsWith("22461") || loginPhoneDigits.startsWith("22462"))
                          ? rawLoginPhone
                          : ""
                      );
                    }
                    setPaymentMethod(option.id);
                    setPaymentPickerVisible(false);
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.optionLabel, { color: colors.text }]}>{option.label}</Text>
                  <View style={[
                    styles.radio,
                    { borderColor: selected ? colors.primary : colors.borderStrong },
                    selected && { backgroundColor: colors.primary },
                  ]}>
                    {selected && <View style={styles.radioInner} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  form: { gap: spacing.lg, paddingBottom: spacing.xxl },
  groupLabel: { ...typography.overline, marginBottom: -spacing.sm },
  fieldLabel: { ...typography.bodyMedium, marginBottom: -spacing.sm },

  // Select field
  selectField: {
    height: 52,
    borderWidth: 1,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  selectValue: { flex: 1, ...typography.body },

  warningRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.xs,
    marginTop: -spacing.sm,
  },
  warningText: { flex: 1, ...typography.caption },

  // Service tags
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: -spacing.sm },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  tagText: { ...typography.captionStrong },
  tagInputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radii.xl,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    height: 52,
    gap: spacing.sm,
  },
  tagInput: { flex: 1, ...typography.body },
  tagAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },

  // Bottom sheet
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  kav: { justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl + spacing.xxl,
    paddingTop: spacing.md,
    ...shadows.lg,
  },
  handle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: spacing.xl,
  },
  sheetTitle: { ...typography.h2, marginBottom: spacing.lg },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  optionLabel: { flex: 1, ...typography.bodyMedium },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "white",
  },
  pressed: { opacity: 0.85 },

  errorText: { ...typography.caption, textAlign: "center" },

  // Avatar
  avatarWrap: {
    alignSelf: "center",
    marginBottom: spacing.xl,
  },
  avatarEditBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  // ID document section
  idSection: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  idTitle: { ...typography.label },
  idStatus: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  idStatusText: { ...typography.body, flex: 1 },
});
