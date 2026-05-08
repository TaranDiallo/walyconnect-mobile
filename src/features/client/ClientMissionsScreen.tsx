import { Ionicons } from "@expo/vector-icons";
import { CommonActions, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useMissionHistory } from "@/features/client/hooks/useMissionHistory";
import { useMissionTracking } from "@/features/client/hooks/useMissionTracking";
import { AppButton } from "@/shared/components/AppButton";
import { ArrivalMap } from "@/shared/components/ArrivalMap";
import { Avatar } from "@/shared/components/Avatar";
import { Card } from "@/shared/components/Card";
import { EmptyState } from "@/shared/components/EmptyState";
import { Screen } from "@/shared/components/Screen";
import { StatusPill } from "@/shared/components/StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { floatingTabBottom, floatingTabHeight, radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;
type PillVariant = "active" | "success" | "warning" | "neutral" | "danger";

const ACTIVE_STATUSES = ["accepted", "en_route", "arrived", "in_progress", "worker_done"];

const STATUS_DISPLAY: Record<string, { label: string; variant: PillVariant }> = {
  draft:            { label: "Brouillon",  variant: "neutral"  },
  searching:        { label: "Envoyée",    variant: "active"   },
  proposed:         { label: "Proposé",    variant: "neutral"  },
  accepted:         { label: "Accepté",    variant: "active"   },
  en_route:         { label: "En route",   variant: "active"   },
  arrived:          { label: "Arrivé",     variant: "active"   },
  in_progress:      { label: "En cours",   variant: "active"   },
  worker_done:      { label: "Terminé",    variant: "warning"  },
  client_confirmed: { label: "Validé",     variant: "success"  },
  closed:           { label: "Fermé",      variant: "success"  },
  cancelled:        { label: "Annulé",     variant: "danger"   },
  disputed:         { label: "Litige",     variant: "danger"   },
};

const STEPS = ["Demande confirmée", "Travailleur en route", "Validation"];

const STATUS_STEP: Record<string, number> = {
  draft: 0, searching: 0, proposed: 0, accepted: 0,
  en_route: 1, arrived: 1, in_progress: 1,
  worker_done: 2, client_confirmed: 2, closed: 2,
  cancelled: -1, disputed: -1,
};

function stepState(index: number, status: string): "done" | "active" | "pending" {
  const current = STATUS_STEP[status] ?? 0;
  if (current < 0) return "pending";
  if (index < current) return "done";
  if (index === current) return "active";
  return "pending";
}

export function ClientMissionsScreen() {
  const navigation = useNavigation<Nav>();
  const colors = useColors();
  const { data: missions = [] } = useMissionHistory();
  const activeMission = missions.find((m) => ACTIVE_STATUSES.includes(m.status));
  const { data: tracking } = useMissionTracking(activeMission?.id);

  const isActive = !!(activeMission && tracking);
  const recent = missions
    .filter((m) => !ACTIVE_STATUSES.includes(m.status))
    .slice(0, 3);

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header fixe ───────────────────────────── */}
      <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {isActive ? "Mission en cours" : "Mission"}
        </Text>
        {isActive && tracking?.address ? (
          <Text style={[styles.headerSub, { color: colors.textTertiary }]} numberOfLines={1}>
            {tracking.address}
          </Text>
        ) : null}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {isActive && tracking ? (
          <>
            <ArrivalMap
              workerLocation={tracking.worker?.location}
              clientLocation={tracking.clientLocation}
            />

            <Card style={styles.etaCard}>
              <View style={styles.etaRow}>
                <Ionicons name="time-outline" size={20} color={colors.primary} />
                <View style={styles.etaCopy}>
                  <Text style={[styles.etaLabel, { color: colors.text }]}>Arrivée estimée</Text>
                  <Text style={[styles.etaSub, { color: colors.textSecondary }]}>
                    {tracking.worker?.name} est en route
                  </Text>
                </View>
                <Text style={[styles.etaValue, { color: colors.primary }]}>
                  {tracking.etaMinutes != null ? `${tracking.etaMinutes} min` : "--"}
                </Text>
              </View>
            </Card>

            <Card style={styles.workerCard}>
              <View style={styles.workerRow}>
                <Avatar name={tracking.worker?.name ?? ""} size={46} />
                <View style={styles.workerCopy}>
                  <Text style={[styles.workerName, { color: colors.text }]}>{tracking.worker?.name}</Text>
                  <Text style={[styles.workerMeta, { color: colors.textSecondary }]}>{tracking.worker?.headline}</Text>
                </View>
                {(tracking.worker?.rating ?? 0) > 0 && (
                  <View style={styles.ratingRow}>
                    <Ionicons name="star" size={13} color={colors.rating} />
                    <Text style={[styles.rating, { color: colors.text }]}>
                      {tracking.worker!.rating.toFixed(1)}
                    </Text>
                  </View>
                )}
              </View>
              <View style={styles.missionActions}>
                <AppButton
                  label="Message"
                  variant="outline"
                  style={styles.actionButton}
                  onPress={() => navigation.navigate("MissionChat", { source: "client", requestId: activeMission!.id })}
                />
                <AppButton
                  label="Appeler"
                  style={styles.actionButton}
                  onPress={() => tracking.worker?.phone && Linking.openURL(`tel:${tracking.worker.phone}`)}
                />
              </View>
            </Card>

            <Card style={styles.progressCard}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Suivi</Text>
              {STEPS.map((step, index) => {
                const state = stepState(index, tracking.status);
                const isLast = index === STEPS.length - 1;
                return (
                  <View key={step} style={styles.stepItem}>
                    <View style={styles.stepIndicator}>
                      <View style={[
                        styles.stepDot,
                        { borderColor: colors.borderStrong, backgroundColor: colors.surface },
                        state === "done" && { backgroundColor: colors.primary, borderColor: colors.primary },
                        state === "active" && { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
                      ]} />
                      {!isLast && (
                        <View style={[
                          styles.stepConnector,
                          { backgroundColor: colors.border },
                          state === "done" && { backgroundColor: colors.primary },
                        ]} />
                      )}
                    </View>
                    <Text style={[
                      styles.stepLabel,
                      { color: colors.textTertiary },
                      state === "done" && { color: colors.textSecondary },
                      state === "active" && { color: colors.text },
                    ]}>
                      {step}
                    </Text>
                  </View>
                );
              })}
            </Card>

            <AppButton
              label="Valider le travail"
              variant="secondary"
              style={styles.validateButton}
              disabled={tracking.status !== "worker_done"}
            />
          </>
        ) : (
          <>
            <EmptyState
              icon="briefcase-outline"
              title="Aucune mission en cours"
              description="Trouvez un prestataire et lancez votre première demande."
            />
            <AppButton
              label="Trouver un service"
              size="small"
              onPress={() => navigation.dispatch(CommonActions.navigate("ClientHome"))}
              style={styles.findButton}
            />

            {recent.length > 0 && (
              <>
                <View style={styles.historyHeader}>
                  <Text style={[styles.historyTitle, { color: colors.text }]}>Dernières demandes</Text>
                  <Pressable onPress={() => navigation.navigate("MissionHistory")}>
                    <Text style={[styles.historyLink, { color: colors.primary }]}>Voir tout</Text>
                  </Pressable>
                </View>

                <View style={[styles.historyList, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {recent.map((mission, i) => {
                    const display = STATUS_DISPLAY[mission.status] ?? {
                      label: mission.status,
                      variant: "neutral" as PillVariant,
                    };
                    return (
                      <Pressable
                        key={mission.id}
                        style={({ pressed }) => [
                          styles.historyItem,
                          i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                          pressed && styles.pressed,
                        ]}
                        onPress={() =>
                          navigation.navigate("MissionDetail", {
                            missionId: mission.id,
                            title: mission.title,
                            category: mission.category,
                            categoryIcon: mission.categoryIcon,
                            address: mission.address,
                            date: mission.date,
                            status: mission.status,
                            workerName: mission.workerName,
                          })
                        }
                      >
                        <View style={[styles.historyIcon, { backgroundColor: colors.primarySubtle }]}>
                          <Ionicons
                            name={mission.categoryIcon as keyof typeof Ionicons.glyphMap}
                            size={18}
                            color={colors.primary}
                          />
                        </View>
                        <View style={styles.historyCopy}>
                          <Text style={[styles.historyItemTitle, { color: colors.text }]} numberOfLines={1}>
                            {mission.title}
                          </Text>
                          <Text style={[styles.historyItemMeta, { color: colors.textTertiary }]}>
                            {mission.address} · {mission.date}
                          </Text>
                        </View>
                        <StatusPill label={display.label} variant={display.variant} />
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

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

  // Active tracking
  etaCard: { marginTop: spacing.md, marginBottom: spacing.md },
  etaRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  etaCopy: { flex: 1 },
  etaLabel: { ...typography.label },
  etaSub: { ...typography.caption, marginTop: spacing.xs },
  etaValue: { ...typography.title },
  workerCard: { marginBottom: spacing.md },
  workerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  workerCopy: { flex: 1 },
  workerName: { ...typography.bodyMedium },
  workerMeta: { ...typography.caption, marginTop: spacing.xs },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  rating: { ...typography.captionStrong },
  missionActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  actionButton: { flex: 1 },
  progressCard: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.h2, marginBottom: spacing.md },
  stepItem: { flexDirection: "row", gap: spacing.md, alignItems: "stretch" },
  stepIndicator: { alignItems: "center", width: 12 },
  stepDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  stepConnector: {
    width: 2,
    minHeight: spacing.xl,
    flex: 1,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  stepLabel: { ...typography.label, flex: 1, paddingBottom: spacing.lg },
  validateButton: { marginTop: spacing.xs },

  findButton: { marginTop: spacing.lg, marginBottom: spacing.xxl },

  // Idle / history
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  historyTitle: { ...typography.h2 },
  historyLink: { ...typography.captionStrong },
  historyList: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 64,
  },
  historyIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  historyCopy: { flex: 1 },
  historyItemTitle: { ...typography.bodyMedium },
  historyItemMeta: { ...typography.caption, marginTop: 2 },
  pressed: { opacity: 0.85 },
});
