import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StyleSheet, Switch, Text, View } from "react-native";
import { useIncomingRequests } from "@/features/worker/hooks/useIncomingRequests";
import { useToggleAvailability, useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { useRequireEmailConfirmed } from "@/core/auth";
import type { RootStackParamList } from "@/core/navigation/types";
import { useTabBarScrollHandler } from "@/core/navigation/TabBarContext";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { EmptyState } from "@/shared/components/EmptyState";
import { EmailConfirmationBanner } from "@/shared/components/EmailConfirmationBanner";
import { Screen } from "@/shared/components/Screen";
import { SkeletonCard } from "@/shared/components/Skeleton";
import { StatusPill } from "@/shared/components/StatusPill";
import { colors } from "@/shared/theme/colors";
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
  const { data: profile } = useWorkerProfile();
  const { data: requests, isLoading } = useIncomingRequests();
  const toggle = useToggleAvailability();

  const isAvailable = profile?.is_available ?? false;
  const count = requests?.length ?? 0;
  const onScroll = useTabBarScrollHandler();
  const requireEmailConfirmed = useRequireEmailConfirmed();

  return (
    <Screen contentStyle={styles.screen} floatingTabBar onScroll={onScroll} banner={<EmailConfirmationBanner />}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Tableau de bord</Text>
          <Text style={styles.title}>Demandes proches</Text>
        </View>
        <View style={styles.availChip}>
          <Text style={[styles.availLabel, { color: isAvailable ? colors.successText : colors.textSecondary }]}>
            {isAvailable ? "Disponible" : "Hors ligne"}
          </Text>
          <Switch
            value={isAvailable}
            onValueChange={(v) => requireEmailConfirmed(() => toggle.mutate(v))}
            trackColor={{ false: colors.borderStrong, true: colors.success }}
            thumbColor={colors.white}
          />
        </View>
      </View>

      {/* Zone */}
      <Card variant="flat" style={styles.zoneCard} padding={spacing.md}>
        <View style={styles.zoneRow}>
          <Ionicons name="location-outline" size={16} color={colors.primary} />
          <Text style={styles.zoneText}>Ratoma, Conakry</Text>
          <View style={styles.dot} />
          <Ionicons name="radio-button-on" size={14} color={colors.primary} />
          <Text style={styles.zoneText}>{profile?.service_radius_km ?? 8} km</Text>
        </View>
      </Card>

      {/* List */}
      <Text style={styles.sectionTitle}>
        {count} demande{count !== 1 ? "s" : ""} disponible{count !== 1 ? "s" : ""}
      </Text>

      {isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : count === 0 ? (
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
          <Card key={req.id} variant="elevated" style={styles.requestCard}>
            <View style={styles.reqHeader}>
              <View style={styles.reqHeaderLeft}>
                <Text style={styles.reqCategory}>{req.category}</Text>
                <Text style={styles.reqTitle}>{req.title}</Text>
              </View>
              <StatusPill
                label={req.urgency}
                variant={URGENCY_VARIANT[req.urgency] ?? "neutral"}
              />
            </View>
            <View style={styles.reqMeta}>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={14} color={colors.textTertiary} />
                <Text style={styles.metaText}>
                  {req.address} · {req.distanceKm} km
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="cash-outline" size={14} color={colors.textTertiary} />
                <Text style={styles.metaText}>{req.budget}</Text>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
  },
  eyebrow: { ...typography.overline, color: colors.textTertiary, marginBottom: 4 },
  title: { ...typography.h1, color: colors.text },
  availChip: { alignItems: "flex-end", gap: 4 },
  availLabel: { ...typography.captionStrong },
  zoneCard: { marginBottom: spacing.xl },
  zoneRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.borderStrong },
  zoneText: { ...typography.caption, color: colors.textSecondary },
  sectionTitle: { ...typography.h2, color: colors.text, marginBottom: spacing.md },
  requestCard: { marginBottom: spacing.md },
  reqHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.sm,
  },
  reqHeaderLeft: { flex: 1, marginRight: spacing.sm },
  reqCategory: { ...typography.overline, color: colors.primary, marginBottom: 3 },
  reqTitle: { ...typography.h3, color: colors.text },
  reqMeta: { gap: spacing.xs, marginBottom: spacing.md },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  metaText: { ...typography.caption, color: colors.textSecondary },
  actions: { flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1, minHeight: 44 },
});
