import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useMissionHistory } from "@/features/client/hooks/useMissionHistory";
import { BackButton } from "@/shared/components/BackButton";
import { EmptyState } from "@/shared/components/EmptyState";
import { Screen } from "@/shared/components/Screen";
import { StatusPill } from "@/shared/components/StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;
type PillVariant = "active" | "success" | "warning" | "neutral" | "danger";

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

export function MissionHistoryScreen() {
  const colors = useColors();
  const navigation = useNavigation<Nav>();
  const { data: missions = [] } = useMissionHistory();

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header fixe ───────────────────────────── */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <BackButton onPress={() => navigation.goBack()} />
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Mes demandes</Text>
          <Text style={[styles.headerSub, { color: colors.textTertiary }]}>Historique de vos demandes.</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {missions.length === 0 ? (
          <EmptyState
            icon="briefcase-outline"
            title="Aucune demande"
            description="Vos demandes de service apparaîtront ici."
          />
        ) : (
          missions.map((mission) => {
            const display = STATUS_DISPLAY[mission.status] ?? { label: mission.status, variant: "neutral" as PillVariant };
            return (
              <Pressable
                key={mission.id}
                style={({ pressed }) => [
                  styles.card,
                  { backgroundColor: colors.surface },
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
                <View style={styles.cardRow}>
                  {/* Icon badge */}
                  <View style={[styles.iconBadge, { backgroundColor: colors.primarySubtle }]}>
                    <Ionicons
                      name={mission.categoryIcon as keyof typeof Ionicons.glyphMap}
                      size={22}
                      color={colors.primary}
                    />
                  </View>

                  {/* Content */}
                  <View style={styles.cardCopy}>
                    <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
                      {mission.title}
                    </Text>
                    <Text style={[styles.cardCategory, { color: colors.textSecondary }]}>
                      {mission.category}
                    </Text>
                    <View style={styles.cardMeta}>
                      <Ionicons name="location-outline" size={12} color={colors.textTertiary} />
                      <Text style={[styles.cardMetaText, { color: colors.textTertiary }]} numberOfLines={1}>
                        {mission.address} · {mission.date}
                      </Text>
                    </View>
                    {mission.workerName ? (
                      <View style={styles.cardWorker}>
                        <Ionicons name="person-outline" size={12} color={colors.primary} />
                        <Text style={[styles.cardWorkerName, { color: colors.textSecondary }]} numberOfLines={1}>
                          {mission.workerName}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Right */}
                  <View style={styles.cardRight}>
                    <StatusPill label={display.label} variant={display.variant} />
                    <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCenter: { flex: 1 },
  headerTitle: { ...typography.h3 },
  headerSub: { ...typography.caption, marginTop: 1 },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },

  card: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    ...shadows.md,
  },
  pressed: { opacity: 0.85 },
  cardRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },

  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  cardCopy: { flex: 1 },
  cardTitle: { ...typography.bodyMedium },
  cardCategory: { ...typography.caption, marginTop: 2 },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  cardMetaText: { ...typography.caption, flex: 1 },
  cardWorker: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  cardWorkerName: { ...typography.caption },

  cardRight: { alignItems: "flex-end", gap: spacing.xs, flexShrink: 0 },
});
