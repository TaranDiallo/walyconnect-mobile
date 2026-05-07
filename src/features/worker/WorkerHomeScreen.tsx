import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useIncomingRequests } from "@/features/worker/hooks/useIncomingRequests";
import { useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { useWorkerLocationSync } from "@/features/worker/hooks/useWorkerLocationSync";
import { WorkerZoneModal } from "@/features/worker/components/WorkerZoneModal";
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

  const [zoneModalVisible, setZoneModalVisible] = useState(false);
  const [location, setLocation] = useState("Ratoma, Conakry");
  const [radius, setRadius] = useState(workerProfile?.service_radius_km ?? 8);

  const rawName =
    profile?.full_name ??
    (user?.user_metadata?.full_name as string | undefined) ??
    "";
  const firstName = rawName.split(" ")[0];
  const greeting = firstName ? `Bonjour ${firstName}` : "Bonjour";

  const isAvailable = workerProfile?.is_available ?? false;
  useWorkerLocationSync(isAvailable);

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <HomeHeader
        greeting={greeting}
        title="Demandes proches"
        onNotificationPress={() => navigation.navigate("Notifications")}
      />

      <Pressable
        onPress={() => setZoneModalVisible(true)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Card variant="flat" style={styles.zoneCard} padding={spacing.md}>
          <View style={styles.zoneRow}>
            <Ionicons name="location-outline" size={16} color={colors.primary} />
            <Text style={[styles.zoneText, { color: colors.textSecondary }]}>{location}</Text>
            <View style={[styles.dot, { backgroundColor: colors.borderStrong }]} />
            <Ionicons name="radio-button-on" size={14} color={colors.primary} />
            <Text style={[styles.zoneText, { color: colors.textSecondary }]}>{radius} km</Text>
            <View style={styles.editIcon}>
              <Ionicons name="pencil-outline" size={14} color={colors.textTertiary} />
            </View>
          </View>
        </Card>
      </Pressable>

      {isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : (requests ?? []).length === 0 ? (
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

      <WorkerZoneModal
        visible={zoneModalVisible}
        currentLocation={location}
        currentRadius={radius}
        onConfirm={(loc, r) => { setLocation(loc); setRadius(r); }}
        onClose={() => setZoneModalVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  zoneCard: { marginBottom: spacing.xl },
  zoneRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 3, height: 3, borderRadius: 2 },
  zoneText: { ...typography.caption },
  editIcon: { marginLeft: "auto" },
  pressed: { opacity: 0.85 },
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
  actionBtn: { flex: 1 },
});
