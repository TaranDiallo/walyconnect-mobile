import { useEffect, useRef } from "react";
import { Ionicons } from "@expo/vector-icons";
import { CommonActions, useIsFocused, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useMissionHistory } from "@/features/client/hooks/useMissionHistory";
import { useRetryServiceRequest } from "@/features/client/hooks/useRetryServiceRequest";
import { AppButton } from "@/shared/components/AppButton";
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


export function ClientMissionsScreen() {
  const navigation = useNavigation<Nav>();
  const colors = useColors();
  const { data: missions = [] } = useMissionHistory();
  const activeMission = missions.find((m) => ACTIVE_STATUSES.includes(m.status));
  const recent = missions
    .filter((m) => !ACTIVE_STATUSES.includes(m.status))
    .slice(0, 3);

  const retryRequest = useRetryServiceRequest();
  const cancelledMission = missions.find((m) => m.status === "cancelled");

  const isFocused = useIsFocused();
  // Ref pour éviter la boucle : on auto-redirige une seule fois par mission.
  const autoRedirected = useRef(false);

  // Réinitialiser la ref si la mission change (nouvelle mission → nouvel auto-redirect).
  useEffect(() => {
    autoRedirected.current = false;
  }, [activeMission?.id]);

  // Auto-redirect : se déclenche quand l'écran est focusé ET quand les données chargent
  // pendant que l'écran est déjà focusé. Utilise reset() pour nettoyer la pile de navigation
  // (évite de revenir sur NearbyMapScreen ou d'autres écrans intermédiaires).
  useEffect(() => {
    if (!isFocused || !activeMission || autoRedirected.current) return;
    autoRedirected.current = true;
    navigation.reset({
      index: 1,
      routes: [
        { name: "AppTabs" },
        { name: "MissionTracking", params: { source: "client", requestId: activeMission.id } },
      ],
    });
  }, [activeMission?.id, isFocused]); // eslint-disable-line react-hooks/exhaustive-deps

  const goToTracking = () => {
    if (activeMission) {
      navigation.navigate("MissionTracking", { source: "client", requestId: activeMission.id });
    }
  };

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header ── */}
      <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {activeMission ? "Mission en cours" : "Mission"}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Mission active : carte cliquable après retour du bouton retour ── */}
        {activeMission && (
          <Pressable
            style={({ pressed }) => [
              styles.activeCard,
              { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
              pressed && styles.pressed,
            ]}
            onPress={goToTracking}
          >
            <View style={[styles.activeIcon, { backgroundColor: colors.surface }]}>
              <Ionicons name="briefcase-outline" size={18} color={colors.primary} />
            </View>
            <View style={styles.activeCopy}>
              <Text style={[styles.activeCardEyebrow, { color: colors.primary }]}>{"MISSION EN COURS"}</Text>
              <Text style={[styles.activeCardTitle, { color: colors.primaryText }]} numberOfLines={1}>
                {activeMission.title}
              </Text>
              <Text style={[styles.activeCardMeta, { color: colors.textSecondary }]}>
                {STATUS_DISPLAY[activeMission.status]?.label ?? activeMission.status}
                {activeMission.workerName ? ` · ${activeMission.workerName}` : ""}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.primary} />
          </Pressable>
        )}

        {/* ── Pas de mission active ── */}
        {!activeMission && (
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
          </>
        )}

        {/* Relancer la recherche si dernière demande annulée */}
        {!activeMission && cancelledMission && (
          <View style={[styles.retryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="refresh-circle-outline" size={20} color={colors.primary} />
            <View style={styles.retryCopy}>
              <Text style={[styles.retryTitle, { color: colors.text }]} numberOfLines={1}>
                {cancelledMission.title}
              </Text>
              <Text style={[styles.retrySub, { color: colors.textSecondary }]}>
                {"Demande annulée · Relancer la recherche ?"}
              </Text>
            </View>
            <AppButton
              label="Relancer"
              size="small"
              loading={retryRequest.isPending}
              onPress={() =>
                retryRequest.mutate(cancelledMission.id, {
                  onSuccess: (newRequestId) =>
                    navigation.navigate("MissionTracking", {
                      source: "client",
                      requestId: newRequestId,
                    }),
                  onError: (e) =>
                    Alert.alert("Erreur", e instanceof Error ? e.message : "Impossible de relancer"),
                })
              }
            />
          </View>
        )}

        {/* ── Historique ── */}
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

  findButton: { marginTop: spacing.lg, marginBottom: spacing.xxl },

  // Carte mission active (visible après retour du bouton retour)
  activeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.xl,
  },
  activeIcon: {
    width: 40, height: 40, borderRadius: radii.md,
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  activeCopy: { flex: 1 },
  activeCardEyebrow: { ...typography.overline, marginBottom: 2 },
  activeCardTitle: { ...typography.bodyMedium },
  activeCardMeta: { ...typography.caption, marginTop: 2 },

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

  retryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.xl,
  },
  retryCopy: { flex: 1 },
  retryTitle: { ...typography.bodyMedium },
  retrySub: { ...typography.caption, marginTop: 2 },
});
