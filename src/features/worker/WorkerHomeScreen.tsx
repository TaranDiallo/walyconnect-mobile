import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StyleSheet, Text, View } from "react-native";
import { useIncomingRequests } from "@/features/worker/hooks/useIncomingRequests";
import { useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { useWorkerLocationSync } from "@/features/worker/hooks/useWorkerLocationSync";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useAuth } from "@/core/auth/AuthProvider";
import type { RootStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { EmptyState } from "@/shared/components/EmptyState";
import { HomeHeader } from "@/shared/components/HomeHeader";
import { Screen } from "@/shared/components/Screen";
import { SkeletonCard } from "@/shared/components/Skeleton";
import { StatusPill } from "@/shared/components/StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

const URGENCY_VARIANT: Record<string, "danger" | "warning" | "neutral"> = {
  "Maintenant": "danger",
  "Aujourd'hui": "warning",
  "Planifié": "neutral",
};

export function WorkerHomeScreen() {
  const navigation = useNavigation<Nav>();
  const colors = useColors();
  const { user } = useAuth();
  const { data: workerProfile } = useWorkerProfile();
  const { data: profile } = useProfile();
  const { data: requests, isLoading } = useIncomingRequests();

  const rawName =
    profile?.full_name ??
    (user?.user_metadata?.full_name as string | undefined) ??
    "";
  const firstName = rawName.split(" ")[0];
  const greeting = firstName ? `Bonjour ${firstName}` : "Bonjour";

  const isAvailable = workerProfile?.is_available ?? false;
  useWorkerLocationSync(isAvailable);
  const count = requests?.length ?? 0;

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <HomeHeader
        greeting={greeting}
        title="Demandes proches"
        onNotificationPress={() => navigation.navigate("Notifications")}
      />

      {/* Zone */}
      <Card variant="flat" style={styles.zoneCard} padding={spacing.md}>
        <View style={styles.zoneRow}>
          <Ionicons name="location-outline" size={16} color={colors.primary} />
          <Text style={[styles.zoneText, { color: colors.textSecondary }]}>Ratoma, Conakry</Text>
          <View style={[styles.dot, { backgroundColor: colors.borderStrong }]} />
          <Ionicons name="radio-button-on" size={14} color={colors.primary} />
          <Text style={[styles.zoneText, { color: colors.textSecondary }]}>{workerProfile?.service_radius_km ?? 8} km</Text>
        </View>
      </Card>

      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        {count} demande{count !== 1 ? "s" : ""} disponible{count !== 1 ? "s" : ""}
      </Text>

      {isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : count === 0 ? (
        <EmptyState
          icon="briefcase-outline"
          title="Aucune demande pour l'instant"
          description={
            isAvailable
              ? "Les nouvelles demandes dans votre zone apparaîtront ici."
              : "Activez votre disponibilité dans l'onglet Métier pour recevoir des demandes."
          }
        />
      ) : (
        requests!.map((req) => (
          <Card key={req.id} variant="elevated" style={styles.requestCard}>
            <View style={styles.reqHeader}>
              <View style={styles.reqHeaderLeft}>
                <Text style={[styles.reqCategory, { color: colors.primary }]}>{req.category}</Text>
                <Text style={[styles.reqTitle, { color: colors.text }]}>{req.title}</Text>
              </View>
              <StatusPill
                label={req.urgency}
                variant={URGENCY_VARIANT[req.urgency] ?? "neutral"}
              />
            </View>
            <View style={styles.reqMeta}>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={14} color={colors.textTertiary} />
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                  {req.address} · {req.distanceKm} km
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="cash-outline" size={14} color={colors.textTertiary} />
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>{req.budget}</Text>
              </View>
            </View>
            <View style={styles.actions}>
              <AppButton
                label="Accepter"
                onPress={() => navigation.navigate("MissionTracking", { source: "worker" })}
                style={styles.actionBtn}
              />
              <AppButton
                label="Refuser"
                variant="outline"
                onPress={() => {}}
                style={styles.actionBtn}
              />
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  zoneCard: { marginBottom: spacing.xl },
  zoneRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 3, height: 3, borderRadius: 2 },
  zoneText: { ...typography.caption },
  sectionTitle: { ...typography.h2, marginBottom: spacing.md },
  requestCard: { marginBottom: spacing.md },
  reqHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.sm,
  },
  reqHeaderLeft: { flex: 1, marginRight: spacing.sm },
  reqCategory: { ...typography.overline, marginBottom: 3 },
  reqTitle: { ...typography.h3 },
  reqMeta: { gap: spacing.xs, marginBottom: spacing.md },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  metaText: { ...typography.caption },
  actions: { flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1, minHeight: 44 },
});
