import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { ActivityIndicator, Alert, Linking, StyleSheet, Text, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { AppButton } from "@/shared/components/AppButton";
import { ArrivalMap } from "@/shared/components/ArrivalMap";
import { Avatar } from "@/shared/components/Avatar";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { fixedActiveMission } from "@/data/fixtures";
import { useMissionTracking } from "@/features/client/hooks/useMissionTracking";
import { useUpdateMissionStatus } from "@/features/client/hooks/useUpdateMissionStatus";
import { useCancelRequest } from "@/features/client/hooks/useServiceRequest";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";
import type { RootStackParamList } from "@/core/navigation/types";

const steps = ["Demande confirmée", "Travailleur en route", "Validation"];
type MissionRoute = RouteProp<RootStackParamList, "MissionTracking">;
type Nav = NativeStackNavigationProp<RootStackParamList>;

const STATUS_STEP: Record<string, number> = {
  draft: 0, searching: 0, proposed: 0, accepted: 0,
  en_route: 1, arrived: 1, in_progress: 1,
  worker_done: 2, client_confirmed: 2, closed: 2,
  cancelled: -1, disputed: -1,
};

const MAP_STATUSES = new Set(["accepted", "en_route", "arrived", "in_progress", "worker_done"]);
const SEARCHING_STATUSES = new Set(["draft", "searching", "proposed"]);

const WORKER_TRANSITIONS: Partial<Record<string, { label: string; next: string }>> = {
  accepted:    { label: "Je suis en route",     next: "en_route"    },
  en_route:    { label: "Je suis arrivé",       next: "arrived"     },
  arrived:     { label: "Commencer le travail", next: "in_progress" },
  in_progress: { label: "Travail terminé",      next: "worker_done" },
};

function getStepState(stepIndex: number, status: string): "done" | "active" | "pending" {
  const current = STATUS_STEP[status] ?? 0;
  if (current < 0) return "pending";
  if (stepIndex < current) return "done";
  if (stepIndex === current) return "active";
  return "pending";
}

function getEtaSubtitle(workerName: string, status: string): string {
  if (status === "arrived" || status === "in_progress") return `${workerName} est sur place`;
  if (status === "worker_done") return "Travail terminé";
  return `${workerName} est en route`;
}

export function MissionTrackingScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<MissionRoute>();
  const colors = useColors();
  const source = route.params?.source ?? "client";
  const requestId = route.params?.requestId;
  const { data: missionData, isLoading } = useMissionTracking(requestId);
  const updateStatus = useUpdateMissionStatus();
  const cancelRequest = useCancelRequest();

  // Fall back to fixture when no requestId (demo mode)
  const demo = !requestId;
  const status = missionData?.status ?? (demo ? fixedActiveMission.status : "searching");
  const title = missionData?.title ?? (demo ? fixedActiveMission.title : "");
  const address = missionData?.address ?? (demo ? fixedActiveMission.address : "");
  const worker = missionData?.worker ?? (demo
    ? { id: "demo", name: fixedActiveMission.workerName, headline: fixedActiveMission.workerTrade, phone: null, avatarUrl: null, rating: 4.9, location: null }
    : null);
  const etaMinutes = missionData?.etaMinutes ?? (demo ? fixedActiveMission.etaMinutes : null);
  const clientLocation = missionData?.clientLocation ?? null;
  const workerLocation = worker?.location ?? null;

  const showMap = MAP_STATUSES.has(status);
  const isSearching = SEARCHING_STATUSES.has(status);
  const canValidate = status === "worker_done";
  const canGoBack = navigation.canGoBack();

  const workerTransition = WORKER_TRANSITIONS[status];

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader
        title="Mission en cours"
        subtitle={address}
        onBack={canGoBack ? () => navigation.goBack() : undefined}
      />

      {isLoading && !missionData && !demo && (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {isSearching && (
        <Card style={styles.searchingCard}>
          <View style={styles.searchingRow}>
            <ActivityIndicator color={colors.primary} size="small" />
            <View style={styles.searchingCopy}>
              <Text style={[styles.searchingTitle, { color: colors.text }]}>
                Recherche en cours…
              </Text>
              <Text style={[styles.searchingSub, { color: colors.textSecondary }]}>
                Nous cherchons un prestataire disponible près de vous · 5 à 15 min
              </Text>
            </View>
          </View>
        </Card>
      )}

      {showMap && (
        <ArrivalMap workerLocation={workerLocation} clientLocation={clientLocation} />
      )}

      {showMap && worker && (
        <Card style={styles.etaCard}>
          <View style={styles.etaRow}>
            <Ionicons name="time-outline" size={20} color={colors.primary} />
            <View style={styles.etaCopy}>
              <Text style={[styles.etaLabel, { color: colors.text }]}>Arrivée estimée</Text>
              <Text style={[styles.etaSub, { color: colors.textSecondary }]}>
                {getEtaSubtitle(worker.name, status)}
              </Text>
            </View>
            <Text style={[styles.etaValue, { color: colors.primary }]}>
              {etaMinutes != null ? `${etaMinutes} min` : "--"}
            </Text>
          </View>
        </Card>
      )}

      {worker && (
        <Card style={styles.workerCard}>
          <View style={styles.workerRow}>
            <Avatar name={worker.name} size={46} />
            <View style={styles.workerCopy}>
              <Text style={[styles.workerName, { color: colors.text }]}>{worker.name}</Text>
              <Text style={[styles.workerMeta, { color: colors.textSecondary }]}>{worker.headline}</Text>
            </View>
            {worker.rating > 0 && (
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={13} color={colors.rating} />
                <Text style={[styles.rating, { color: colors.text }]}>{worker.rating.toFixed(1)}</Text>
              </View>
            )}
          </View>
          <View style={styles.actions}>
            <AppButton
              label="Message"
              variant="outline"
              style={styles.actionButton}
              onPress={() => navigation.navigate("MissionChat", { source, requestId })}
            />
            <AppButton
              label="Appeler"
              style={styles.actionButton}
              onPress={() => worker.phone && Linking.openURL(`tel:${worker.phone}`)}
            />
          </View>
        </Card>
      )}

      <Card style={styles.progressCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Suivi</Text>
        {steps.map((step, index) => {
          const state = getStepState(index, status);
          const isLast = index === steps.length - 1;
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

      {/* Annuler la demande — client uniquement pendant la recherche */}
      {source !== "worker" && requestId && isSearching && (
        <AppButton
          label="Annuler la demande"
          variant="outline"
          style={styles.validateButton}
          loading={cancelRequest.isPending}
          onPress={() =>
            cancelRequest.mutate(requestId, {
              onSuccess: () => navigation.goBack(),
              onError: () =>
                Alert.alert("Erreur", "Impossible d'annuler la demande. Réessayez."),
            })
          }
        />
      )}

      {/* Valider le travail — client uniquement quand worker_done */}
      {source !== "worker" && requestId && (
        <AppButton
          label="Valider le travail"
          variant="secondary"
          style={styles.validateButton}
          disabled={!canValidate || updateStatus.isPending}
          loading={updateStatus.isPending}
          onPress={() => {
            if (!canValidate) return;
            updateStatus.mutate(
              { requestId, status: "client_confirmed" },
              {
                onSuccess: () => navigation.goBack(),
                onError: () =>
                  Alert.alert("Erreur", "Impossible de valider le travail. Réessayez."),
              },
            );
          }}
        />
      )}

      {/* Action contextuelle worker — bouton unique, libellé selon le statut */}
      {source === "worker" && requestId && workerTransition && (
        <AppButton
          label={workerTransition.label}
          style={styles.validateButton}
          loading={updateStatus.isPending}
          onPress={() =>
            updateStatus.mutate(
              { requestId, status: workerTransition.next },
              {
                onError: () =>
                  Alert.alert("Erreur", "Impossible de mettre à jour le statut. Réessayez."),
              },
            )
          }
        />
      )}

      {/* Worker — attente validation client */}
      {source === "worker" && status === "worker_done" && (
        <AppButton
          label="En attente de validation client"
          variant="outline"
          style={styles.validateButton}
          disabled
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  loadingRow: { alignItems: "center", paddingVertical: spacing.lg },
  searchingCard: { marginBottom: spacing.md },
  searchingRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  searchingCopy: { flex: 1 },
  searchingTitle: { ...typography.bodyMedium },
  searchingSub: { ...typography.caption, marginTop: spacing.xs },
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
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  actionButton: { flex: 1 },
  progressCard: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.h2, marginBottom: spacing.md },
  stepItem: { flexDirection: "row", gap: spacing.md, alignItems: "stretch" },
  stepIndicator: { alignItems: "center", width: 12 },
  stepDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  stepConnector: {
    width: 2,
    minHeight: spacing.xl,
    flex: 1,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  stepLabel: {
    ...typography.label,
    flex: 1,
    paddingBottom: spacing.lg,
  },
  validateButton: { marginTop: spacing.xs },
});
