import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { StyleSheet, Text, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { AppButton } from "@/shared/components/AppButton";
import { ArrivalMap } from "@/shared/components/ArrivalMap";
import { Avatar } from "@/shared/components/Avatar";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { fixedActiveMission } from "@/data/fixtures";
import { useMissionTracking } from "@/features/client/hooks/useMissionTracking";
import { colors } from "@/shared/theme/colors";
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

function getStepState(stepIndex: number, status: string): "done" | "active" | "pending" {
  const current = STATUS_STEP[status] ?? 0;
  if (current < 0) return "pending";
  if (stepIndex < current) return "done";
  if (stepIndex === current) return "active";
  return "pending";
}

export function MissionTrackingScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<MissionRoute>();
  const source = route.params?.source ?? "client";
  const { data: missionData } = useMissionTracking();
  const activeMission = missionData ?? fixedActiveMission;
  const canGoBack = navigation.canGoBack();

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader
        title="Mission en cours"
        subtitle={activeMission.address}
        onBack={canGoBack ? () => navigation.goBack() : undefined}
        right={<StatusPill label="En route" variant="active" />}
      />

      <ArrivalMap />

      {/* ETA */}
      <Card style={styles.etaCard}>
        <View style={styles.etaRow}>
          <Ionicons name="time-outline" size={20} color={colors.primary} />
          <View style={styles.etaCopy}>
            <Text style={styles.etaLabel}>Arrivée estimée</Text>
            <Text style={styles.etaSub}>{activeMission.workerName} est en route</Text>
          </View>
          <Text style={styles.etaValue}>{activeMission.etaMinutes} min</Text>
        </View>
      </Card>

      <Card style={styles.workerCard}>
        <View style={styles.workerRow}>
          <Avatar name={activeMission.workerName} size={46} />
          <View style={styles.workerCopy}>
            <Text style={styles.workerName}>{activeMission.workerName}</Text>
            <Text style={styles.workerMeta}>{activeMission.workerTrade}</Text>
          </View>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={13} color={colors.rating} />
            <Text style={styles.rating}>4.9</Text>
          </View>
        </View>
        <View style={styles.actions}>
          <AppButton
            label="Message"
            variant="outline"
            style={styles.actionButton}
            onPress={() => navigation.navigate("MissionChat", { source })}
          />
          <AppButton label="Appeler" style={styles.actionButton} />
        </View>
      </Card>

      <Card style={styles.progressCard}>
        <Text style={styles.sectionTitle}>Suivi</Text>
        {steps.map((step, index) => {
          const state = getStepState(index, activeMission.status);
          const isLast = index === steps.length - 1;
          return (
            <View key={step} style={styles.stepItem}>
              <View style={styles.stepIndicator}>
                <View style={[
                  styles.stepDot,
                  state === "done" && styles.stepDotDone,
                  state === "active" && styles.stepDotActive,
                ]} />
                {!isLast && (
                  <View style={[styles.stepConnector, state === "done" && styles.stepConnectorDone]} />
                )}
              </View>
              <Text style={[
                styles.stepLabel,
                state === "done" && styles.stepLabelDone,
                state === "active" && styles.stepLabelActive,
              ]}>
                {step}
              </Text>
            </View>
          );
        })}
      </Card>

      <AppButton label="Valider le travail" variant="secondary" style={styles.validateButton} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingTop: spacing.lg
  },
  etaCard: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  etaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  etaCopy: { flex: 1 },
  etaLabel: { ...typography.label, color: colors.text },
  etaSub: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  etaValue: { ...typography.title, color: colors.primary },
  workerCard: {
    marginBottom: spacing.md
  },
  workerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md
  },
  workerCopy: {
    flex: 1
  },
  workerName: {
    ...typography.bodyMedium,
    color: colors.text
  },
  workerMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs
  },
  rating: {
    ...typography.captionStrong,
    color: colors.text
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.lg
  },
  actionButton: {
    flex: 1
  },
  progressCard: {
    marginBottom: spacing.lg
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text,
    marginBottom: spacing.md
  },
  stepItem: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "stretch",
  },
  stepIndicator: {
    alignItems: "center",
    width: 12,
  },
  stepDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  stepDotDone: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stepDotActive: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  stepConnector: {
    width: 2,
    minHeight: spacing.xl,
    flex: 1,
    backgroundColor: colors.border,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  stepConnectorDone: {
    backgroundColor: colors.primary,
  },
  stepLabel: {
    ...typography.label,
    color: colors.textTertiary,
    flex: 1,
    paddingBottom: spacing.lg,
  },
  stepLabelDone: {
    color: colors.textSecondary,
  },
  stepLabelActive: {
    color: colors.text,
  },
  validateButton: {
    marginTop: spacing.xs
  }
});
