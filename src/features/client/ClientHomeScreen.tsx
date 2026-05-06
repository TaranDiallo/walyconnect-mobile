import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNearbyWorkers } from "@/features/client/hooks/useNearbyWorkers";
import { useServiceCategories } from "@/features/client/hooks/useServiceCategories";
import { useAuth } from "@/core/auth/AuthProvider";
import { useProfile } from "@/features/profile/hooks/useProfile";
import type { RootStackParamList } from "@/core/navigation/types";
import { fixedActiveMission } from "@/data/fixtures";
import { Avatar } from "@/shared/components/Avatar";
import { EmptyState } from "@/shared/components/EmptyState";
import { IconBadge } from "@/shared/components/IconBadge";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { SkeletonCard } from "@/shared/components/Skeleton";
import { StatusPill } from "@/shared/components/StatusPill";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

const HAS_UNREAD_NOTIFICATIONS = true;

// TODO: replace with real mission state hook
const SHOW_ACTIVE_MISSION = true;

export function ClientHomeScreen() {
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const [search, setSearch] = useState("");

  const { data: workers, isLoading } = useNearbyWorkers();
  const { data: categories, isLoading: categoriesLoading } = useServiceCategories();
  const { data: profile } = useProfile();
  const availableWorkers = (workers ?? []).filter((w) => w.available);

  const rawName =
    profile?.full_name ??
    (user?.user_metadata?.full_name as string | undefined) ??
    "";
  const firstName = rawName.split(" ")[0];

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>{firstName ? `Bonjour ${firstName}` : "Bonjour"}</Text>
          <Text style={styles.title}>De quoi avez-vous besoin ?</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => navigation.navigate("Notifications")}
            style={({ pressed }) => [styles.bellButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
            {HAS_UNREAD_NOTIFICATIONS && <View style={styles.bellBadge} />}
          </Pressable>
          <Avatar name={rawName || "?"} size={42} />
        </View>
      </View>

      {/* Active mission banner */}
      {SHOW_ACTIVE_MISSION && (
        <Pressable
          style={({ pressed }) => [styles.missionBanner, pressed && styles.pressed]}
          onPress={() => navigation.navigate("MissionTracking", { source: "client" })}
        >
          <View style={styles.missionBannerIcon}>
            <Ionicons name="briefcase" size={18} color={colors.primary} />
          </View>
          <View style={styles.missionBannerCopy}>
            <Text style={styles.missionBannerLabel}>Mission en cours</Text>
            <Text style={styles.missionBannerSub} numberOfLines={1}>
              {fixedActiveMission.workerName} · {fixedActiveMission.status === "en_route" ? "En route" : "En cours"} · {fixedActiveMission.etaMinutes} min
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
        </Pressable>
      )}

      {/* Location */}
      <Pressable
        onPress={() => {}}
        accessibilityRole="button"
        accessibilityLabel="Changer de quartier d'intervention"
        style={({ pressed }) => [styles.locationBox, pressed && styles.pressed]}
      >
        <Ionicons name="location" color={colors.primary} size={20} />
        <View style={styles.locationCopy}>
          <Text style={styles.locationLabel}>Intervention à</Text>
          <Text style={styles.locationText}>Nongo, Conakry</Text>
        </View>
        <Ionicons name="chevron-forward" color={colors.textTertiary} size={18} />
      </Pressable>

      {/* Search */}
      <View style={styles.searchWrapper}>
        <Input
          leftIcon="search-outline"
          placeholder="Rechercher un service…"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Categories */}
      <Text style={styles.servicesTitle}>Services</Text>
      {categoriesLoading ? (
        <View style={styles.categoryGrid}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <View key={i} style={[styles.categoryCard, styles.categorySkeleton]} />
          ))}
        </View>
      ) : (
        <View style={styles.categoryGrid}>
          {(categories ?? []).map((cat) => (
            <Pressable
              key={cat.id}
              style={({ pressed }) => [styles.categoryCard, pressed && styles.pressed]}
              onPress={() => navigation.navigate("RequestDetails", { categoryId: cat.id })}
            >
              <IconBadge
                name={cat.icon as keyof typeof Ionicons.glyphMap}
                color={colors.primary}
                backgroundColor={colors.primarySubtle}
                size={40}
                iconSize={20}
              />
              <Text style={styles.categoryName}>{cat.name}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {/* Workers */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Disponibles maintenant</Text>
        <StatusPill
          label={`${availableWorkers.length} en ligne`}
          variant="success"
          icon="radio-button-on"
        />
      </View>

      {isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : availableWorkers.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="Aucun travailleur disponible"
          description="Réessayez dans quelques minutes."
        />
      ) : (
        availableWorkers.map((worker) => (
          <Pressable
            key={worker.id}
            style={({ pressed }) => [styles.workerCard, pressed && styles.pressed]}
            onPress={() => navigation.navigate("RequestDetails", { workerId: worker.id })}
          >
            <View style={styles.workerRow}>
              <Avatar name={worker.name} size={48} />
              <View style={styles.workerCopy}>
                <Text style={styles.workerName}>{worker.name}</Text>
                <Text style={styles.workerMeta}>{worker.trade}</Text>
                <View style={styles.workerStats}>
                  <Ionicons name="star" size={12} color={colors.rating} />
                  <Text style={styles.rating}>{worker.rating}</Text>
                  <Text style={styles.dot}>·</Text>
                  <Ionicons name="location-outline" size={12} color={colors.textTertiary} />
                  <Text style={styles.distance}>
                    {worker.distanceKm} km · {worker.etaMinutes} min
                  </Text>
                </View>
              </View>
              <View style={styles.workerRight}>
                <Text style={styles.workerPrice}>{worker.priceHint}</Text>
                <Ionicons name="chevron-forward" color={colors.textTertiary} size={16} />
              </View>
            </View>
          </Pressable>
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
  eyebrow: {
    ...typography.label,
    fontWeight: "500" as const,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  title: { ...typography.h1, color: colors.text },
  missionBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
  },
  missionBannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  missionBannerCopy: { flex: 1 },
  missionBannerLabel: { ...typography.captionStrong, color: colors.primary },
  missionBannerSub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  locationBox: {
    height: 60,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  locationCopy: { flex: 1 },
  locationLabel: { ...typography.overline, color: colors.textTertiary },
  locationText: { ...typography.bodyMedium, color: colors.text, marginTop: 2 },
  searchWrapper: { marginBottom: spacing.xxxl },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  sectionTitle: { ...typography.h2, color: colors.text },
  servicesTitle: { ...typography.h2, color: colors.text, marginBottom: spacing.xl },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
  categoryCard: {
    width: "31%",
    minHeight: 100,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
    alignItems: "center",
  },
  categoryName: { ...typography.captionStrong, color: colors.text, textAlign: "center" },
  categorySkeleton: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
  },
  workerCard: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.md,
  },
  workerRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  workerCopy: { flex: 1 },
  workerName: { ...typography.bodyMedium, color: colors.text },
  workerMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  workerStats: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  rating: { ...typography.captionStrong, color: colors.text },
  dot: { color: colors.textTertiary },
  distance: { ...typography.caption, color: colors.textTertiary },
  workerRight: {
    alignItems: "flex-end",
    gap: spacing.xs,
  },
  workerPrice: {
    ...typography.captionStrong,
    color: colors.text,
    textAlign: "right",
    flexShrink: 1,
  },
  pressed: { opacity: 0.75 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  bellBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
  },
});
