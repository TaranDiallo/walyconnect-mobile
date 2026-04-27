import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { ArrivalMap } from "@/shared/components/ArrivalMap";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { fixedActiveMission } from "@/data/fixtures";
import { useMissionTracking } from "@/features/client/hooks/useMissionTracking";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";
import type { RootStackParamList } from "@/core/navigation/types";

const steps = ["Demande confirmée", "Travailleur en route", "Validation"];
type MissionRoute = RouteProp<RootStackParamList, "MissionTracking">;

export function MissionTrackingScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<MissionRoute>();
  const source = route.params?.source ?? "client";
  const { data: missionData } = useMissionTracking();
  const activeMission = missionData ?? fixedActiveMission;

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader title="Mission en cours" subtitle={activeMission.address} right={<StatusPill label="En route" variant="active" />} />

      <ArrivalMap etaMinutes={activeMission.etaMinutes} />

      <Card style={styles.arrivalCard}>
        <Text style={styles.arrivalLabel}>Arrivée estimée</Text>
        <Text style={styles.arrivalValue}>{activeMission.etaMinutes} min</Text>
        <Text style={styles.arrivalText}>{activeMission.workerName} est en route.</Text>
      </Card>

      <Card style={styles.workerCard}>
        <View style={styles.workerRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>M</Text>
          </View>
          <View style={styles.workerCopy}>
            <Text style={styles.workerName}>{activeMission.workerName}</Text>
            <Text style={styles.workerMeta}>{activeMission.workerTrade}</Text>
          </View>
          <Text style={styles.rating}>4.9</Text>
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
        {steps.map((step, index) => (
          <View key={step} style={styles.stepRow}>
            <View style={[styles.stepDot, index < 2 && styles.stepDotDone]} />
            <Text style={[styles.stepText, index < 2 && styles.stepTextDone]}>{step}</Text>
          </View>
        ))}
      </Card>

      <AppButton label="Valider le travail" variant="secondary" />
      <AppButton label="Retour accueil" variant="ghost" onPress={() => navigation.navigate("ClientTabs")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingTop: 16
  },
  arrivalCard: {
    marginBottom: 12
  },
  arrivalLabel: {
    color: colors.muted,
    fontWeight: "800"
  },
  arrivalValue: {
    color: colors.text,
    fontSize: 34,
    fontWeight: "900",
    marginTop: 4
  },
  arrivalText: {
    color: colors.muted,
    marginTop: 3
  },
  workerCard: {
    marginBottom: 12
  },
  workerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: {
    color: colors.white,
    fontWeight: "900"
  },
  workerCopy: {
    flex: 1
  },
  workerName: {
    color: colors.text,
    fontWeight: "900"
  },
  workerMeta: {
    color: colors.muted,
    marginTop: 3
  },
  rating: {
    color: colors.text,
    fontWeight: "900"
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14
  },
  actionButton: {
    flex: 1
  },
  progressCard: {
    marginBottom: 16
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text,
    marginBottom: 12
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.borderStrong
  },
  stepDotDone: {
    backgroundColor: colors.primary
  },
  stepText: {
    color: colors.muted,
    fontWeight: "800"
  },
  stepTextDone: {
    color: colors.text
  }
});
