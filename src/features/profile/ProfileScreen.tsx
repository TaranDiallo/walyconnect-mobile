import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { formatPhone } from "@/shared/utils/phone";
import { useAuth } from "@/core/auth/AuthProvider";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useDeleteAccount } from "@/features/profile/hooks/useDeleteAccount";
import { useAppearancePref } from "@/features/profile/hooks/useAppearancePref";
import { useNotificationPrefs } from "@/features/profile/hooks/useNotificationPrefs";
import { useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { ProfileIdentityCard } from "@/shared/components/ProfileIdentityCard";
import { Screen } from "@/shared/components/Screen";
import { StatusPill } from "@/shared/components/StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { floatingTabBottom, floatingTabHeight, radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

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

// ── Sub-components ────────────────────────────────────────────────────────────

function SettingRow({ item, isFirst }: { item: ProfileSetting; isFirst: boolean }) {
  const colors = useColors();

  const rowContent = (
    <View style={[styles.settingRow, !isFirst && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
      <Ionicons name={item.icon} size={20} color={colors.textTertiary} />
      <Text style={[styles.settingLabel, { color: colors.text }]}>{item.label}</Text>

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
        <Text style={[styles.settingValue, { color: colors.textSecondary }]}>{item.value}</Text>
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
  const colors = useColors();
  const { demoRole, accountType, signOut } = useAuth();
  const isWorker = demoRole === "worker" || accountType === "worker";

  const { data: profile } = useProfile();
  const { data: workerProfile } = useWorkerProfile({ enabled: isWorker });
  const notifPrefs = useNotificationPrefs();
  const appearance = useAppearancePref();
  const deleteAccount = useDeleteAccount();

  const displayName = profile?.full_name ?? "—";
  const roleLabel = isWorker ? "Prestataire" : "Client";

  const notifSetting: ProfileSetting = {
    icon: "notifications-outline",
    label: "Notifications",
    toggle: { value: notifPrefs.enabled, onToggle: notifPrefs.toggle },
  };

  const pickAppearance = () =>
    Alert.alert("Apparence", undefined, [
      { text: "Automatique", onPress: () => appearance.set("system") },
      { text: "Claire", onPress: () => appearance.set("light") },
      { text: "Sombre", onPress: () => appearance.set("dark") },
      { text: "Annuler", style: "cancel" },
    ]);

  const appearanceSetting: ProfileSetting = {
    icon: "contrast-outline",
    label: "Apparence",
    value: appearance.label,
    tappable: true,
    onPress: pickAppearance,
  };

  const sharedBottomSettings: ProfileSetting[] = [
    { icon: "language-outline", label: "Langue", value: "Français", tappable: true },
    {
      icon: "help-circle-outline",
      label: "Aide & Support",
      tappable: true,
      onPress: () => Linking.openURL("mailto:support@walyconnect.com"),
    },
    { icon: "information-circle-outline", label: "À propos", value: "v1.0.0" },
  ];

  const clientSettings: ProfileSetting[] = [
    notifSetting,
    appearanceSetting,
    { icon: "card-outline", label: "Moyen de paiement", value: "À configurer", tappable: true },
    { icon: "location-outline", label: "Adresse habituelle", value: profile?.city ?? "Non renseignée", tappable: true },
    {
      icon: "time-outline",
      label: "Mes demandes",
      value: "Voir l'historique",
      tappable: true,
      onPress: () => navigation.navigate("MissionHistory"),
    },
    ...sharedBottomSettings,
  ];

  const workerSettings: ProfileSetting[] = isWorker
    ? [notifSetting, appearanceSetting, ...sharedBottomSettings]
    : [];

  const roleSettings = isWorker ? workerSettings : clientSettings;

  const workerStats = [
    { label: "Missions", value: String(workerProfile?.completed_jobs ?? 0) },
    { label: "Note moy.", value: workerProfile?.rating != null ? String(workerProfile.rating) : "—" },
  ];

  const infoRows: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }[] = [
    { icon: "call-outline", label: "Téléphone", value: formatPhone(profile?.phone) },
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
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header fixe ───────────────────────────── */}
      <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {isWorker ? "Mon compte" : "Mon profil"}
        </Text>
        <Text style={[styles.headerSub, { color: colors.textTertiary }]}>
          {isWorker ? "Vos informations et paramètres." : "Votre profil et préférences."}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
      {isWorker && (
        <ProfileIdentityCard
          name={displayName}
          meta={workerProfile?.headline ?? undefined}
          uri={profile?.avatar_url}
          onEdit={() => navigation.navigate("EditProfile")}
          style={styles.identityCard}
        />
      )}

      {isWorker && (
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Activité</Text>
          <View style={styles.statsRow}>
            {workerStats.map((stat, i) => (
              <View key={stat.label} style={[styles.statCell, i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border }]}>
                <Text style={[styles.statValue, { color: colors.text }]}>{stat.value}</Text>
                <Text style={[styles.statLabel, { color: colors.textTertiary }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}

      <Card style={styles.card}>
        <View style={styles.infoHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {isWorker ? "Informations" : displayName}
          </Text>
          {!isWorker && (
            <Pressable
              onPress={() => navigation.navigate("EditProfile")}
              hitSlop={8}
              style={[styles.editBtn, { backgroundColor: colors.primarySubtle }]}
            >
              <Ionicons name="create" size={22} color={colors.primary} />
            </Pressable>
          )}
        </View>
        {infoRows.map((row, i) => (
          <View key={row.label} style={[styles.infoRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
            <Ionicons name={row.icon} color={colors.textTertiary} size={20} />
            <View style={styles.infoCopy}>
              <Text style={[styles.infoLabel, { color: colors.textTertiary }]}>{row.label}</Text>
              <Text style={[styles.infoText, { color: colors.text }]}>{row.value}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Paramètres</Text>
        {roleSettings.map((item, i) => (
          <SettingRow key={item.label} item={item} isFirst={i === 0} />
        ))}
      </Card>

      <View style={styles.actions}>
        <View style={styles.dangerGroup}>
          <AppButton label="Déconnexion" variant="ghostDanger" onPress={confirmSignOut} />
          <AppButton
            label="Supprimer mon compte"
            variant="ghostDanger"
            onPress={confirmDeleteAccount}
            loading={deleteAccount.isPending}
          />
        </View>
      </View>
      </ScrollView>
    </Screen>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { ...typography.h2 },
  headerSub: { ...typography.caption, marginTop: 2 },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: floatingTabHeight + floatingTabBottom + spacing.xl,
  },
  identityCard: { marginBottom: spacing.md },
  card: { marginBottom: spacing.md },
  sectionTitle: { ...typography.h2, marginBottom: spacing.md },
  infoHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  editBtn: { width: 36, height: 36, borderRadius: radii.sm, alignItems: "center", justifyContent: "center" },

  statsRow: { flexDirection: "row" },
  statCell: { flex: 1, alignItems: "center", gap: spacing.xs },
  statValue: { ...typography.h2 },
  statLabel: { ...typography.caption },

  infoRow: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: spacing.md },
  infoCopy: { flex: 1 },
  infoLabel: { ...typography.caption },
  infoText: { ...typography.bodyMedium, marginTop: spacing.xs },

  settingRow: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: spacing.md },
  settingLabel: { flex: 1, ...typography.bodyMedium },
  settingValue: { ...typography.label },

  pressed: { opacity: 0.85 },
  actions: { gap: spacing.lg },
  dangerGroup: { gap: 2 },
});
