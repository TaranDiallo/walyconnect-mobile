import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StyleSheet, Switch, Text, View, ActivityIndicator } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useToggleAvailability, useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { useIdDocumentUpload } from "@/features/worker/hooks/useIdDocumentUpload";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { ProfileIdentityCard } from "@/shared/components/ProfileIdentityCard";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";
import type { VerificationStatus } from "@/shared/types/database";

const VERIFICATION_PILL: Record<VerificationStatus, { label: string; variant: "neutral" | "success" | "danger" | "warning" }> = {
  pending:  { label: "À vérifier", variant: "warning" },
  verified: { label: "Vérifié",    variant: "success" },
  rejected: { label: "Refusé",     variant: "danger"  },
};

// ── Local config row ──────────────────────────────────────────────────────────

type ConfigRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  toggle?: { value: boolean; onToggle: (next: boolean) => void };
  isFirst?: boolean;
};

function ConfigRow({ icon, label, value, toggle, isFirst = false }: ConfigRowProps) {
  const colors = useColors();

  return (
    <View style={[styles.configRow, !isFirst && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
      <Ionicons name={icon} size={20} color={colors.textTertiary} />
      <Text style={[styles.configLabel, { color: colors.text }]}>{label}</Text>
      {toggle ? (
        <Switch
          value={toggle.value}
          onValueChange={toggle.onToggle}
          trackColor={{ false: colors.borderStrong, true: colors.primary }}
          thumbColor={colors.surface}
          ios_backgroundColor={colors.borderStrong}
        />
      ) : (
        <Text style={[styles.configValue, { color: colors.textSecondary }]}>{value}</Text>
      )}
    </View>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

export function WorkerProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const colors = useColors();
  const { data: profile } = useProfile();
  const { data: workerProfile } = useWorkerProfile();
  const toggleAvailability = useToggleAvailability();
  const uploadIdDocument = useIdDocumentUpload();

  const workerServices = workerProfile?.services ?? [];
  const workerCity = workerProfile?.base_city ?? profile?.city ?? null;

  const displayName = profile?.full_name ?? "—";
  const displayCity = profile?.city ?? "Conakry";
  const verificationStatus = workerProfile?.verification_status ?? "pending";
  const verificationPill = VERIFICATION_PILL[verificationStatus];
  const meta = workerProfile?.headline ?? `Prestataire · ${displayCity}`;

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader
        title="Profil métier"
        subtitle="Ce que les clients voient avant de réserver."
        titleAlign="left"
      />

      <ProfileIdentityCard
        name={displayName}
        meta={meta}
        pillLabel={verificationPill.label}
        pillVariant={verificationPill.variant}
        style={styles.identityCard}
      />

      <Card style={styles.card}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Mon profil de service</Text>
        <ConfigRow
          icon="radio-button-on-outline"
          label="Disponibilité"
          toggle={{
            value: workerProfile?.is_available ?? false,
            onToggle: (next) => toggleAvailability.mutate(next),
          }}
          isFirst
        />
        <ConfigRow
          icon="navigate-outline"
          label="Rayon d'intervention"
          value={`${workerProfile?.service_radius_km ?? "—"} km`}
        />
        <ConfigRow
          icon="cash-outline"
          label="Tarif minimum"
          value={workerProfile?.min_price
            ? `${workerProfile.min_price.toLocaleString()} GNF`
            : "Non défini"}
        />
        <ConfigRow
          icon="wallet-outline"
          label="Mode de paiement"
          value={workerProfile?.payment_method ?? "Non défini"}
        />

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {workerServices.length > 0 && (
          <>
            <Text style={[styles.subLabel, { color: colors.textTertiary }]}>Services</Text>
            <View style={[styles.chipRow, styles.chipRowSpaced]}>
              {workerServices.map((svc) => (
                <View key={svc} style={[styles.chip, { backgroundColor: colors.surfaceAlt }]}>
                  <Text style={[styles.chipText, { color: colors.text }]}>{svc}</Text>
                </View>
              ))}
            </View>
          </>
        )}
        {workerCity && (
          <>
            <Text style={[styles.subLabel, { color: colors.textTertiary }]}>Zone de base</Text>
            <View style={styles.chipRow}>
              <View style={[styles.chip, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={[styles.chipText, { color: colors.text }]}>{workerCity}</Text>
              </View>
            </View>
          </>
        )}
      </Card>

      <Card style={styles.card}>
        <View style={styles.identityHeader}>
          <Text style={[styles.sectionTitle, styles.sectionTitleInline, { color: colors.text }]}>{"Vérification d'identité"}</Text>
          {verificationStatus === "verified" ? (
            <StatusPill label="Profil vérifié" variant="success" icon="checkmark-circle" />
          ) : verificationStatus === "rejected" ? (
            <StatusPill label="Document refusé" variant="danger" />
          ) : (
            <StatusPill label="À vérifier" variant="warning" />
          )}
        </View>

        {verificationStatus === "verified" ? (
          <View style={styles.documentRow}>
            <Ionicons name="id-card" color={colors.success} size={20} />
            <Text style={[styles.documentLabel, { color: colors.text }]}>Identité confirmée</Text>
          </View>
        ) : (
          <>
            <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
              {verificationStatus === "rejected"
                ? "Votre document a été refusé. Soumettez une pièce d'identité valide (CNI, passeport)."
                : workerProfile?.identity_document_url
                  ? "Document reçu, en attente de vérification par notre équipe."
                  : "Soumettez une pièce d'identité valide (CNI, passeport) pour vérifier votre profil."}
            </Text>
            {workerProfile?.identity_document_url ? (
              <View style={styles.documentRow}>
                <Ionicons name="id-card-outline" color={colors.textTertiary} size={20} />
                <Text style={[styles.documentLabel, { color: colors.text }]}>{"Pièce d'identité"}</Text>
                <StatusPill label="Soumis" variant="active" />
              </View>
            ) : (
              <AppButton
                label={uploadIdDocument.isPending ? "Envoi en cours…" : "Ajouter un document d'identité"}
                variant="outline"
                size="small"
                style={styles.idButton}
                disabled={uploadIdDocument.isPending}
                onPress={() => uploadIdDocument.mutate()}
              />
            )}
            {uploadIdDocument.isPending && (
              <ActivityIndicator size="small" color={colors.primary} style={styles.idSpinner} />
            )}
          </>
        )}
      </Card>

      <AppButton
        label="Modifier mon profil métier"
        onPress={() => navigation.navigate("EditWorkerProfile")}
        style={styles.cta}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  identityCard: { marginBottom: spacing.md },
  card: { marginBottom: spacing.md },
  cta: { marginBottom: spacing.xl },
  sectionTitle: { ...typography.h2, marginBottom: spacing.md },
  sectionTitleInline: { marginBottom: 0 },
  bodyText: { ...typography.body, marginBottom: spacing.md },

  configRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  configLabel: { flex: 1, ...typography.bodyMedium },
  configValue: { ...typography.label },

  divider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.md },
  subLabel: { ...typography.overline, marginBottom: spacing.sm },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chipRowSpaced: { marginBottom: spacing.md },
  chip: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipText: { ...typography.captionStrong },

  identityHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  documentRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  documentLabel: { flex: 1, ...typography.bodyMedium },
  idButton: {},
  idSpinner: { marginTop: spacing.sm },
});
