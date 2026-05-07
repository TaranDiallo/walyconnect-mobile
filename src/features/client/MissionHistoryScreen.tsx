import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useMissionHistory } from "@/features/client/hooks/useMissionHistory";
import { EmptyState } from "@/shared/components/EmptyState";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type PillVariant = "active" | "success" | "warning" | "neutral" | "danger";

const STATUS_DISPLAY: Record<string, { label: string; variant: PillVariant }> = {
  draft:            { label: "Brouillon",  variant: "neutral"  },
  searching:        { label: "Recherche",  variant: "neutral"  },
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

export function MissionHistoryScreen() {
  const colors = useColors();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { data: missions = [] } = useMissionHistory();

  return (
    <Screen>
      <ScreenHeader
        title="Mes demandes"
        subtitle="Historique de vos demandes de service."
        onBack={() => navigation.goBack()}
      />

      {missions.length === 0 ? (
        <EmptyState
          icon="briefcase-outline"
          title="Aucune demande"
          description="Vos demandes de service apparaîtront ici."
        />
      ) : (
        <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {missions.map((mission, i) => {
            const display = STATUS_DISPLAY[mission.status] ?? { label: mission.status, variant: "neutral" as PillVariant };
            return (
              <View
                key={mission.id}
                style={[
                  styles.item,
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: colors.primarySubtle }]}>
                  <Ionicons
                    name={mission.categoryIcon as keyof typeof Ionicons.glyphMap}
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.copy}>
                  <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{mission.title}</Text>
                  <Text style={[styles.meta, { color: colors.textTertiary }]}>
                    {mission.address} · {mission.date}
                  </Text>
                  {mission.workerName ? (
                    <Text style={[styles.worker, { color: colors.textSecondary }]} numberOfLines={1}>{mission.workerName}</Text>
                  ) : null}
                </View>
                <StatusPill label={display.label} variant={display.variant} />
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 64,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  copy: { flex: 1 },
  title: { ...typography.bodyMedium },
  meta: { ...typography.caption, marginTop: 2 },
  worker: { ...typography.caption, marginTop: 2 },
});
