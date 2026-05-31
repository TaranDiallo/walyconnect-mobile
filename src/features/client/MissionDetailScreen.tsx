import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { BackButton } from "@/shared/components/BackButton";
import { Screen } from "@/shared/components/Screen";
import { StatusPill } from "@/shared/components/StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Route = RouteProp<RootStackParamList, "MissionDetail">;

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

const TIMELINE = [
  { key: "searching",        label: "Demande envoyée"     },
  { key: "accepted",         label: "Travailleur assigné" },
  { key: "in_progress",      label: "En cours"            },
  { key: "client_confirmed", label: "Terminé"             },
];

const STATUS_INDEX: Record<string, number> = {
  draft: -1, searching: 0, proposed: 0,
  accepted: 1, en_route: 1, arrived: 1,
  in_progress: 2, worker_done: 2,
  client_confirmed: 3, closed: 3,
  cancelled: -2, disputed: -2,
};

function stepState(index: number, status: string): "done" | "active" | "pending" {
  const current = STATUS_INDEX[status] ?? 0;
  if (current < 0) return "pending";
  if (index < current) return "done";
  if (index === current) return "active";
  return "pending";
}

export function MissionDetailScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const colors = useColors();
  const display = STATUS_DISPLAY[params.status] ?? { label: params.status, variant: "neutral" as PillVariant };

  const detailRows = [
    params.date ? { icon: "calendar-outline" as const, label: "Date", value: params.date } : null,
    { icon: "location-outline" as const, label: "Adresse", value: params.address },
    params.category ? { icon: "grid-outline" as const, label: "Catégorie", value: params.category } : null,
  ].filter(Boolean) as { icon: "calendar-outline" | "location-outline" | "grid-outline"; label: string; value: string }[];

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header fixe ───────────────────────────── */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <BackButton onPress={() => navigation.goBack()} />
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {params.title}
          </Text>
          <Text style={[styles.headerSub, { color: colors.textTertiary }]} numberOfLines={1}>
            {params.category}
          </Text>
        </View>
        <StatusPill label={display.label} variant={display.variant} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Identité de la demande ─── */}
        <View style={styles.section}>
          <View style={styles.missionIdentity}>
            <View style={[styles.iconWrap, { backgroundColor: colors.primarySubtle }]}>
              <Ionicons
                name={(params.categoryIcon ?? "briefcase-outline") as keyof typeof Ionicons.glyphMap}
                size={28}
                color={colors.primary}
              />
            </View>
            <View style={styles.missionCopy}>
              <Text style={[styles.missionTitle, { color: colors.text }]}>{params.title}</Text>
              {params.category ? <Text style={[styles.missionCategory, { color: colors.textSecondary }]}>{params.category}</Text> : null}
            </View>
          </View>
        </View>

        {/* ── Détails ─── */}
        <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>Détails</Text>
          {detailRows.map((row, i) => (
            <View
              key={row.label}
              style={[
                styles.detailRow,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
              ]}
            >
              <Ionicons name={row.icon} size={16} color={colors.primary} />
              <Text style={[styles.detailLabel, { color: colors.text }]}>{row.label}</Text>
              <Text style={[styles.detailValue, { color: colors.textSecondary }]}>{row.value}</Text>
            </View>
          ))}
        </View>

        {/* ── Travailleur ─── */}
        {params.workerName ? (
          <>
            <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>Travailleur</Text>
              <View style={styles.workerRow}>
                <View style={[styles.workerAvatar, { backgroundColor: colors.primarySubtle }]}>
                  <Ionicons name="person" size={18} color={colors.primary} />
                </View>
                <Text style={[styles.workerName, { color: colors.text }]}>{params.workerName}</Text>
              </View>
            </View>
          </>
        ) : null}

        {/* ── Suivi ─── */}
        <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>Suivi</Text>
          {TIMELINE.map((step, index) => {
            const state = stepState(index, params.status);
            const isLast = index === TIMELINE.length - 1;
            return (
              <View key={step.key} style={styles.timelineItem}>
                <View style={styles.timelineIndicator}>
                  <View style={[
                    styles.timelineDot,
                    { borderColor: colors.borderStrong, backgroundColor: colors.surface },
                    state === "done" && { backgroundColor: colors.primary, borderColor: colors.primary },
                    state === "active" && { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
                  ]} />
                  {!isLast && (
                    <View style={[
                      styles.timelineConnector,
                      { backgroundColor: colors.border },
                      state === "done" && { backgroundColor: colors.primary },
                    ]} />
                  )}
                </View>
                <Text style={[
                  styles.timelineLabel,
                  { color: colors.textTertiary },
                  state === "done" && { color: colors.textSecondary },
                  state === "active" && { color: colors.text },
                ]}>
                  {step.label}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },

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

  sectionDivider: { height: 8 },
  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  sectionLabel: { ...typography.overline, textTransform: "uppercase", marginBottom: spacing.md },

  missionIdentity: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  missionCopy: { flex: 1 },
  missionTitle: { ...typography.h3 },
  missionCategory: { ...typography.caption, marginTop: spacing.xs },

  detailRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  detailLabel: { flex: 1, ...typography.bodyMedium },
  detailValue: { ...typography.label },

  workerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  workerAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  workerName: { ...typography.bodyMedium },

  timelineItem: { flexDirection: "row", gap: spacing.md, alignItems: "stretch" },
  timelineIndicator: { alignItems: "center", width: 12 },
  timelineDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  timelineConnector: {
    width: 2,
    minHeight: spacing.xl,
    flex: 1,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  timelineLabel: { ...typography.label, flex: 1, paddingBottom: spacing.lg },
});
