import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { useAuth } from "@/core/auth/AuthProvider";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

const CLIENT_SETTINGS = [
  { label: "Adresses enregistrées", value: "Maison · Nongo" },
  { label: "Téléphone", value: "+224 6XX XX XX XX" },
  { label: "Notifications", value: "Activées" },
  { label: "Moyen de paiement", value: "À configurer" },
];

const WORKER_SETTINGS = [
  { label: "Disponibilité", value: "Active" },
  { label: "Rayon d'intervention", value: "8 km" },
  { label: "Mode de paiement", value: "Orange Money" },
  { label: "Vérification", value: "En attente" },
];

export function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { demoRole, signOut } = useAuth();
  const { data: profile } = useProfile();
  const roleLabel = demoRole === "worker" ? "Travailleur" : "Client";
  const roleSettings = demoRole === "worker" ? WORKER_SETTINGS : CLIENT_SETTINGS;

  const displayName = profile?.full_name ?? "—";
  const displayPhone = profile?.phone ?? "—";
  const displayCity = profile?.city ?? "—";

  const rows = [
    { icon: "call-outline" as const, label: "Téléphone", value: displayPhone },
    { icon: "mail-outline" as const, label: "Email", value: "alpha@walyconnect.com" },
    { icon: "location-outline" as const, label: "Ville", value: displayCity },
  ];

  const handleSignOut = async () => {
    await signOut();
    navigation.navigate("Welcome");
  };

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader title="Compte" />

      <Card style={styles.identityCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>A</Text>
        </View>
        <View style={styles.identityCopy}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.meta}>Compte WalyConnect</Text>
        </View>
        <StatusPill label={roleLabel} variant="active" />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Informations</Text>
        {rows.map((row) => (
          <View key={row.label} style={styles.row}>
            <Ionicons name={row.icon} color={colors.text} size={20} />
            <View style={styles.rowCopy}>
              <Text style={styles.rowLabel}>{row.label}</Text>
              <Text style={styles.rowText}>{row.value}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>{demoRole === "worker" ? "Configuration travailleur" : "Configuration client"}</Text>
        {roleSettings.map((setting) => (
          <View key={setting.label} style={styles.settingRow}>
            <Text style={styles.settingLabel}>{setting.label}</Text>
            <Text style={styles.settingValue}>{setting.value}</Text>
          </View>
        ))}
      </Card>

      <View style={styles.actions}>
        <AppButton label="Modifier mon profil" />
        {demoRole === "worker" ? (
          <AppButton
            label="Voir mon portefeuille"
            variant="outline"
            onPress={() => navigation.navigate("WorkerTabs", { screen: "WorkerWallet" })}
          />
        ) : null}
        <AppButton label="Changer d'espace" variant="outline" onPress={() => navigation.navigate("Welcome")} />
        <AppButton label="Déconnexion" variant="ghost" onPress={handleSignOut} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingTop: 16
  },
  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: {
    color: colors.white,
    fontSize: 18,
    fontWeight: "900"
  },
  identityCopy: {
    flex: 1
  },
  name: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "900"
  },
  meta: {
    color: colors.muted,
    marginTop: 3
  },
  card: {
    marginBottom: 12
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text,
    marginBottom: 12
  },
  row: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  rowCopy: {
    flex: 1
  },
  rowLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700"
  },
  rowText: {
    color: colors.text,
    fontWeight: "800",
    marginTop: 2
  },
  settingRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  settingLabel: {
    flex: 1,
    color: colors.text,
    fontWeight: "800"
  },
  settingValue: {
    color: colors.muted,
    fontWeight: "800",
    textAlign: "right",
    maxWidth: 160
  },
  actions: {
    gap: 10
  }
});
