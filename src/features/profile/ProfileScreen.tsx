import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Alert, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useAuth } from "@/core/auth/AuthProvider";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useDeleteAccount } from "@/features/profile/hooks/useDeleteAccount";
import { useNotificationPrefs } from "@/features/profile/hooks/useNotificationPrefs";
import { useToggleAvailability, useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { ProfileIdentityCard } from "@/shared/components/ProfileIdentityCard";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";
import type { VerificationStatus } from "@/shared/types/database";

// ── Types ─────────────────────────────────────────────────────────────────────

type PillVariant = "active" | "success" | "warning" | "neutral" | "danger";

type ProfileSetting = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  pill?: { label: string; variant: PillVariant };
  toggle?: { value: boolean; onToggle: (next: boolean) => void };
  tappable?: boolean;
  onPress?: () => void;
};

const VERIFICATION_PILL: Record<VerificationStatus, { label: string; variant: PillVariant }> = {
  pending:  { label: "En attente", variant: "neutral" },
  verified: { label: "Vérifié",    variant: "success" },
  rejected: { label: "Refusé",     variant: "danger"  },
};

// ── Sub-components ────────────────────────────────────────────────────────────

function SettingRow({ item, isFirst }: { item: ProfileSetting; isFirst: boolean }) {
  const rowContent = (
    <View style={[styles.settingRow, !isFirst && styles.settingRowBorder]}>
      <Ionicons name={item.icon} size={20} color={colors.textTertiary} />
      <Text style={styles.settingLabel}>{item.label}</Text>

      {item.toggle ? (
        <Switch
          value={item.toggle.value}
          onValueChange={item.toggle.onToggle}
          trackColor={{ false: colors.borderStrong, true: colors.primary }}
          thumbColor={colors.surface}
          ios_backgroundColor={colors.borderStrong}
        />
      ) : item.pill ? (
        <StatusPill label={item.pill.label} variant={item.pill.variant} />
      ) : (
        <Text style={styles.settingValue}>{item.value}</Text>
      )}

      {item.tappable && (
        <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
      )}
    </View>
  );

  if (item.tappable || item.onPress) {
    return (
      <Pressable onPress={item.onPress} style={({ pressed }) => pressed && styles.pressed}>
        {rowContent}
      </Pressable>
    );
  }
  return rowContent;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export function ProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { demoRole, accountType, signOut } = useAuth();
  const isWorker = demoRole === "worker" || accountType === "worker";

  const { data: profile } = useProfile();
  const { data: workerProfile } = useWorkerProfile({ enabled: isWorker });
  const toggleAvailability = useToggleAvailability();
  const notifPrefs = useNotificationPrefs();
  const deleteAccount = useDeleteAccount();

  const displayName = profile?.full_name ?? "—";
  const roleLabel = isWorker ? "Prestataire" : "Client";

  const notifSetting: ProfileSetting = {
    icon: "notifications-outline",
    label: "Notifications",
    toggle: { value: notifPrefs.enabled, onToggle: notifPrefs.toggle },
  };

  // Client settings with live navigation callbacks
  const clientSettings: ProfileSetting[] = [
    notifSetting,
    { icon: "card-outline", label: "Moyen de paiement", value: "À configurer", tappable: true },
    { icon: "language-outline", label: "Langue", value: "Français" },
    { icon: "location-outline", label: "Adresse habituelle", value: "Nongo, Conakry", tappable: true },
    {
      icon: "time-outline",
      label: "Mes demandes",
      value: "Voir l'historique",
      tappable: true,
      onPress: () => navigation.navigate("MissionHistory"),
    },
  ];

  // Worker settings built from live data (W1 + W2 + W3)
  const workerSettings: ProfileSetting[] = isWorker ? [
    {
      icon: "radio-button-on-outline",
      label: "Disponibilité",
      toggle: {
        value: workerProfile?.is_available ?? false,
        onToggle: (next) => toggleAvailability.mutate(next),
      },
    },
    {
      icon: "navigate-outline",
      label: "Rayon d'intervention",
      value: `${workerProfile?.service_radius_km ?? "—"} km`,
      tappable: true,
    },
    {
      icon: "cash-outline",
      label: "Tarif minimum",
      value: workerProfile?.min_price
        ? `${workerProfile.min_price.toLocaleString()} GNF`
        : "Non défini",
      tappable: true,
    },
    {
      icon: "wallet-outline",
      label: "Mode de paiement",
      value: "Orange Money",
      tappable: true,
    },
    {
      icon: "shield-checkmark-outline",
      label: "Vérification",
      pill: VERIFICATION_PILL[workerProfile?.verification_status ?? "pending"],
    },
    notifSetting,
  ] : [];

  const roleSettings = isWorker ? workerSettings : clientSettings;

  const workerStats = [
    { label: "Missions", value: String(workerProfile?.completed_jobs ?? 0) },
    { label: "Note moy.", value: workerProfile?.rating != null ? String(workerProfile.rating) : "—" },
    { label: "Ce mois", value: "0 GNF" },
  ];

  const infoRows: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }[] = [
    { icon: "call-outline", label: "Téléphone", value: profile?.phone ?? "—" },
    { icon: "mail-outline", label: "Email", value: profile?.email ?? "—" },
    { icon: "location-outline", label: "Ville", value: profile?.city ?? "—" },
  ];

  const confirmSignOut = () => {
    Alert.alert(
      "Déconnexion",
      "Êtes-vous sûr de vouloir vous déconnecter ?",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Déconnexion", style: "destructive", onPress: signOut },
      ],
      { cancelable: true }
    );
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      "Supprimer mon compte",
      "Cette action est irréversible. Toutes vos données seront définitivement supprimées.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () =>
            Alert.alert(
              "Confirmer la suppression",
              "Êtes-vous absolument certain ? Votre compte sera supprimé immédiatement.",
              [
                { text: "Annuler", style: "cancel" },
                {
                  text: "Supprimer définitivement",
                  style: "destructive",
                  onPress: () => deleteAccount.mutate(undefined, { onSuccess: signOut }),
                },
              ]
            ),
        },
      ],
      { cancelable: true }
    );
  };

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader title="Compte" />

      <ProfileIdentityCard
        name={displayName}
        meta="Compte WalyConnect"
        pillLabel={roleLabel}
        pillVariant="active"
        uri={profile?.avatar_url}
        style={styles.identityCard}
      />

      {isWorker && (
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Activité</Text>
          <View style={styles.statsRow}>
            {workerStats.map((stat, i) => (
              <View key={stat.label} style={[styles.statCell, i > 0 && styles.statCellBorder]}>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Informations</Text>
        {infoRows.map((row, i) => (
          <View key={row.label} style={[styles.infoRow, i > 0 && styles.infoRowBorder]}>
            <Ionicons name={row.icon} color={colors.textTertiary} size={20} />
            <View style={styles.infoCopy}>
              <Text style={styles.infoLabel}>{row.label}</Text>
              <Text style={styles.infoText}>{row.value}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isWorker ? "Configuration prestataire" : "Configuration client"}
        </Text>
        {roleSettings.map((item, i) => (
          <SettingRow key={item.label} item={item} isFirst={i === 0} />
        ))}
      </Card>

      <View style={styles.actions}>
        <AppButton
          label="Modifier mon profil"
          onPress={() => navigation.navigate("EditProfile")}
        />
        <AppButton label="Déconnexion" variant="ghostDanger" onPress={confirmSignOut} />
        <AppButton
          label="Supprimer mon compte"
          variant="ghostDanger"
          onPress={confirmDeleteAccount}
          loading={deleteAccount.isPending}
        />
      </View>
    </Screen>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  identityCard: { marginBottom: spacing.md },
  card: { marginBottom: spacing.md },
  sectionTitle: { ...typography.h2, color: colors.text, marginBottom: spacing.md },

  statsRow: { flexDirection: "row" },
  statCell: { flex: 1, alignItems: "center", gap: spacing.xs },
  statCellBorder: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.border,
  },
  statValue: { ...typography.h2, color: colors.text },
  statLabel: { ...typography.caption, color: colors.textTertiary },

  infoRow: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: spacing.md },
  infoRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  infoCopy: { flex: 1 },
  infoLabel: { ...typography.caption, color: colors.textTertiary },
  infoText: { ...typography.bodyMedium, color: colors.text, marginTop: spacing.xs },

  settingRow: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: spacing.md },
  settingRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  settingLabel: { flex: 1, ...typography.bodyMedium, color: colors.text },
  settingValue: { ...typography.label, color: colors.textSecondary },

  pressed: { opacity: 0.7 },
  actions: { gap: spacing.md },
});
