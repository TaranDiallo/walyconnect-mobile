import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useIncomingRequests } from "@/features/worker/hooks/useIncomingRequests";
import { useWorkerMissionHistory } from "@/features/worker/hooks/useWorkerMissionHistory";
import { useRespondToAssignment } from "@/features/worker/hooks/useRespondToAssignment";
import { useExpressAvailability } from "@/features/worker/hooks/useExpressAvailability";
import { useToggleAvailability, useUpdateWorkerProfile, useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { useWorkerLocationSync } from "@/features/worker/hooks/useWorkerLocationSync";
import { WorkerZoneModal } from "@/features/worker/components/WorkerZoneModal";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useAuth } from "@/core/auth/AuthProvider";
import type { RootStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { EmptyState } from "@/shared/components/EmptyState";
import { HomeHeader } from "@/shared/components/HomeHeader";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import { Screen } from "@/shared/components/Screen";
import { SkeletonCard } from "@/shared/components/Skeleton";
import { StatusPill } from "@/shared/components/StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

const WORKER_ACTIVE_STATUSES = new Set(["accepted", "en_route", "arrived", "in_progress", "worker_done"]);

const URGENCY_VARIANT: Record<string, "danger" | "warning" | "neutral"> = {
  "Maintenant": "danger",
  "Aujourd'hui": "warning",
  "Planifié": "neutral",
};

type PillVariant = "neutral" | "active" | "success" | "warning" | "danger";
const HISTORY_STATUS: Record<string, { label: string; variant: PillVariant }> = {
  // assignment statuses
  declined: { label: "Refusé", variant: "neutral" },
  expired: { label: "Expiré", variant: "neutral" },
  cancelled: { label: "Annulé", variant: "neutral" },
  accepted: { label: "Accepté", variant: "active" },
  // request lifecycle statuses (once accepted)
  en_route: { label: "En route", variant: "active" },
  arrived: { label: "Arrivé", variant: "active" },
  in_progress: { label: "En cours", variant: "active" },
  worker_done: { label: "Terminé", variant: "active" },
  client_confirmed: { label: "Confirmé", variant: "success" },
  closed: { label: "Terminé", variant: "success" },
  disputed: { label: "Litige", variant: "danger" },
};

export function WorkerHomeScreen() {
  const navigation = useNavigation<Nav>();
  const colors = useColors();
  const { user } = useAuth();
  const { data: workerProfile } = useWorkerProfile();
  const { data: profile } = useProfile();
  const { data: requests, isLoading } = useIncomingRequests();
  const { data: history } = useWorkerMissionHistory();
  const respondToAssignment = useRespondToAssignment();
  const expressAvailability = useExpressAvailability();
  const { unreadCount } = useNotifications();

  const updateWorkerProfile = useUpdateWorkerProfile();
  const toggleAvailability = useToggleAvailability();

  const [zoneModalVisible, setZoneModalVisible] = useState(false);
  const [location, setLocation] = useState(workerProfile?.base_city ?? profile?.city ?? "Conakry");
  const [radius, setRadius] = useState(workerProfile?.service_radius_km ?? 15);

  // Sync once the async profile loads
  useEffect(() => {
    if (workerProfile?.base_city) setLocation(workerProfile.base_city);
    if (workerProfile?.service_radius_km) setRadius(workerProfile.service_radius_km);
  }, [workerProfile?.base_city, workerProfile?.service_radius_km]);

  const rawName =
    profile?.full_name ??
    (user?.user_metadata?.full_name as string | undefined) ??
    "";
  const firstName = rawName.split(" ")[0];
  const greeting = firstName ? `Bonjour ${firstName}` : "Bonjour";

  const isAvailable = workerProfile?.is_available ?? false;
  useWorkerLocationSync(isAvailable);

  const activeMission = (history ?? []).find((m) => WORKER_ACTIVE_STATUSES.has(m.status));

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <HomeHeader
        greeting={greeting}
        title="Demandes proches"
        onNotificationPress={() => navigation.navigate("Notifications")}
        hasUnread={unreadCount > 0}
        style={{ marginBottom: spacing.sm }}
      />

      <View style={[styles.availabilityRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.availabilityLabel, { color: colors.text }]}>Je suis disponible</Text>
        <Switch
          value={isAvailable}
          onValueChange={(value) => toggleAvailability.mutate(value)}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#fff"
        />
      </View>

      <Pressable
        onPress={() => setZoneModalVisible(true)}
        accessibilityRole="button"
        accessibilityLabel="Modifier la zone d'intervention"
        style={({ pressed }) => [
          styles.zoneBox,
          { backgroundColor: colors.surface, borderColor: colors.border },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="location" color={colors.primary} size={20} />
        <View style={styles.zoneCopy}>
          <Text style={[styles.zoneLabel, { color: colors.textTertiary }]}>{"Zone d'intervention"}</Text>
          <Text style={[styles.zoneValue, { color: colors.text }]}>{location} · {radius} km</Text>
        </View>
        <Ionicons name="chevron-forward" color={colors.textTertiary} size={18} />
      </Pressable>

      {/* Mission en cours — accès direct depuis WorkerHome */}
      {activeMission && (
        <Pressable
          onPress={() => navigation.navigate("MissionTracking", { requestId: activeMission.id, source: "worker" })}
          style={({ pressed }) => [
            styles.activeMissionCard,
            { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
            pressed && styles.pressed,
          ]}
        >
          <View style={[styles.activeMissionIcon, { backgroundColor: colors.surface }]}>
            <Ionicons name="briefcase" size={18} color={colors.primary} />
          </View>
          <View style={styles.activeMissionCopy}>
            <Text style={[styles.activeMissionEyebrow, { color: colors.primary }]}>{"MISSION EN COURS"}</Text>
            <Text style={[styles.activeMissionTitle, { color: colors.primaryText }]} numberOfLines={1}>
              {activeMission.title}
            </Text>
            <Text style={[styles.activeMissionMeta, { color: colors.textSecondary }]}>
              {HISTORY_STATUS[activeMission.status]?.label ?? activeMission.status}
              {activeMission.address ? ` · ${activeMission.address.split(",")[0]}` : ""}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
        </Pressable>
      )}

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
              : "Activez votre disponibilité pour recevoir des demandes."
          }
        />
      ) : (
        requests!.map((req) => (
          <Pressable
            key={req.id}
            onPress={() =>
              navigation.navigate("WorkerRequestDetail", {
                requestId: req.id,
                assignmentId: req.assignmentId ?? "",
                title: req.title,
                category: req.category,
                address: req.address,
                urgency: req.urgency,
                budget: req.budget,
                distanceKm: req.distanceKm,
                isDirect: req.isDirect,
              })
            }
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Card variant="elevated" style={styles.requestCard}>
              {/* Ligne 1 : catégorie + urgence */}
              <View style={styles.reqTop}>
                <Text style={[styles.reqCategory, { color: colors.primary }]}>{req.category}</Text>
                <StatusPill label={req.urgency} variant={URGENCY_VARIANT[req.urgency] ?? "neutral"} />
              </View>

              {/* Ligne 2 : titre */}
              <Text style={[styles.reqTitle, { color: colors.text }]} numberOfLines={2}>
                {req.title}
              </Text>

              {/* Ligne 3 : meta compacte */}
              <View style={styles.reqMeta}>
                <Ionicons name="location-outline" size={13} color={colors.textTertiary} />
                <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                  {req.address}
                </Text>
                <Text style={[styles.metaDot, { color: colors.textTertiary }]}>·</Text>
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>{req.distanceKm} km</Text>
                <Text style={[styles.metaDot, { color: colors.textTertiary }]}>·</Text>
                <Ionicons name="cash-outline" size={13} color={colors.textTertiary} />
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>{req.budget}</Text>
              </View>

              {/* Actions */}
              {req.isDirect ? (
                <View style={styles.actions}>
                  <AppButton
                    label="Accepter"
                    size="small"
                    loading={respondToAssignment.isPending}
                    onPress={() => {
                      if (!req.assignmentId) return;
                      respondToAssignment.mutate(
                        { assignmentId: req.assignmentId, response: "accepted" },
                        {
                          onSuccess: () =>
                            navigation.navigate("MissionTracking", {
                              requestId: req.id,
                              source: "worker",
                            }),
                        }
                      );
                    }}
                    style={styles.actionBtn}
                  />
                  <AppButton
                    label="Refuser"
                    variant="outline"
                    size="small"
                    loading={respondToAssignment.isPending}
                    onPress={() => {
                      if (!req.assignmentId) return;
                      respondToAssignment.mutate({
                        assignmentId: req.assignmentId,
                        response: "declined",
                      });
                    }}
                    style={styles.actionBtn}
                  />
                </View>
              ) : (
                <AppButton
                  label="Voir les détails"
                  variant="outline"
                  size="small"
                  style={styles.detailBtn}
                  onPress={() =>
                    navigation.navigate("WorkerRequestDetail", {
                      requestId: req.id,
                      assignmentId: req.assignmentId ?? "",
                      title: req.title,
                      category: req.category,
                      address: req.address,
                      urgency: req.urgency,
                      budget: req.budget,
                      distanceKm: req.distanceKm,
                      isDirect: false,
                    })
                  }
                />
              )}
            </Card>
          </Pressable>
        ))
      )}

      {/* Missions passées */}
      {(history ?? []).length > 0 && (
        <>
          <Text style={[styles.historySectionTitle, { color: colors.text }]}>Missions passées</Text>
          <Card style={styles.historyCard}>
            {(history ?? []).map((m, i) => (
              <View
                key={m.id}
                style={[
                  styles.historyRow,
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                ]}
              >
                <View style={[styles.historyIcon, { backgroundColor: colors.surfaceAlt }]}>
                  <Ionicons
                    name={m.categoryIcon as keyof typeof Ionicons.glyphMap}
                    size={18}
                    color={colors.textTertiary}
                  />
                </View>
                <View style={styles.historyCopy}>
                  <Text style={[styles.historyTitle, { color: colors.text }]} numberOfLines={1}>
                    {m.title}
                  </Text>
                  <Text style={[styles.historyMeta, { color: colors.textSecondary }]}>
                    {m.address} · {m.date}
                  </Text>
                </View>
                <StatusPill
                  label={HISTORY_STATUS[m.status]?.label ?? m.status}
                  variant={HISTORY_STATUS[m.status]?.variant ?? "neutral"}
                />
              </View>
            ))}
          </Card>
        </>
      )}

      <WorkerZoneModal
        visible={zoneModalVisible}
        currentLocation={location}
        currentRadius={radius}
        onConfirm={(loc, r) => {
          setLocation(loc);
          setRadius(r);
          updateWorkerProfile.mutate({ base_city: loc, service_radius_km: r });
        }}
        onClose={() => setZoneModalVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  zoneBox: {
    height: 60,
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  zoneCopy: { flex: 1 },
  zoneLabel: { ...typography.overline },
  zoneValue: { ...typography.bodyMedium, marginTop: 2 },
  pressed: { opacity: 0.85 },
  activeMissionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.xl,
  },
  activeMissionIcon: {
    width: 40, height: 40, borderRadius: radii.md,
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  activeMissionCopy: { flex: 1 },
  activeMissionEyebrow: { ...typography.overline, marginBottom: 2 },
  activeMissionTitle: { ...typography.bodyMedium },
  activeMissionMeta: { ...typography.caption, marginTop: 2 },
  requestCard: { marginBottom: spacing.md },
  reqTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  reqCategory: { ...typography.overline },
  reqTitle: { ...typography.h3, marginBottom: spacing.sm },
  reqMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  metaText: { ...typography.caption },
  metaDot: { ...typography.caption },
  actions: { flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1 },
  detailBtn: {},

  availabilityRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  availabilityLabel: { ...typography.bodyMedium, flex: 1 },

  historySectionTitle: { ...typography.h2, marginBottom: spacing.md, marginTop: spacing.lg },
  historyCard: { marginBottom: spacing.xl },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  historyIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  historyCopy: { flex: 1 },
  historyTitle: { ...typography.bodyMedium },
  historyMeta: { ...typography.caption, marginTop: 2 },
});
