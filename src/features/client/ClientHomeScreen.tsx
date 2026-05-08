import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useNearbyWorkers } from "@/features/client/hooks/useNearbyWorkers";
import { useServiceCategories } from "@/features/client/hooks/useServiceCategories";
import { useAuth } from "@/core/auth/AuthProvider";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useMissionHistory } from "@/features/client/hooks/useMissionHistory";
import type { RootStackParamList } from "@/core/navigation/types";
import { LocationPickerModal } from "@/features/client/components/LocationPickerModal";
import { Avatar } from "@/shared/components/Avatar";
import { EmptyState } from "@/shared/components/EmptyState";
import { HomeHeader } from "@/shared/components/HomeHeader";
import { IconBadge } from "@/shared/components/IconBadge";
import { SearchBar } from "@/shared/components/SearchBar";
import { Screen } from "@/shared/components/Screen";
import { SkeletonCard } from "@/shared/components/Skeleton";
import { StatusPill } from "@/shared/components/StatusPill";
import { useColors } from "@/shared/theme/ThemeContext";
import { floatingTabBottom, floatingTabHeight, radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

const HAS_UNREAD_NOTIFICATIONS = false;

export function ClientHomeScreen() {
  const navigation = useNavigation<Nav>();
  const colors = useColors();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [locationPickerVisible, setLocationPickerVisible] = useState(false);

  const { data: workers, isLoading } = useNearbyWorkers();
  const { data: categories, isLoading: categoriesLoading } = useServiceCategories();
  const { data: profile } = useProfile();
  const ACTIVE_STATUSES = ["accepted", "en_route", "arrived", "in_progress", "worker_done"];
  const { data: missionHistory } = useMissionHistory();
  const activeMission = (missionHistory ?? []).find((m) => ACTIVE_STATUSES.includes(m.status));

  const query = search.toLowerCase();
  const availableWorkers = (workers ?? []).filter((w) => w.available);
  const filteredCategories = query
    ? (categories ?? []).filter((c) => c.name.toLowerCase().includes(query))
    : (categories ?? []);
  const filteredWorkers = query
    ? availableWorkers.filter(
        (w) =>
          w.name.toLowerCase().includes(query) ||
          w.trade.toLowerCase().includes(query)
      )
    : availableWorkers;

  useEffect(() => {
    if (profile?.city) setLocation((prev) => prev || profile.city!);
  }, [profile?.city]);

  const rawName =
    profile?.full_name ??
    (user?.user_metadata?.full_name as string | undefined) ??
    "";
  const firstName = rawName.split(" ")[0];

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header fixe ───────────────────────────── */}
      <HomeHeader
        greeting={firstName ? `Bonjour ${firstName}` : "Bonjour"}
        title="De quoi avez-vous besoin ?"
        onNotificationPress={() => navigation.navigate("Notifications")}
        hasUnread={HAS_UNREAD_NOTIFICATIONS}
        style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.background }]}
      />

      {/* ── Contenu défilant ──────────────────────── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Active mission banner */}
        {activeMission && (
          <Pressable
            style={({ pressed }) => [
              styles.missionBanner,
              { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
              pressed && styles.pressed,
            ]}
            onPress={() => navigation.navigate("MissionTracking", { source: "client" })}
          >
            <View style={[styles.missionBannerIcon, { backgroundColor: colors.surface }]}>
              <Ionicons name="briefcase" size={18} color={colors.primary} />
            </View>
            <View style={styles.missionBannerCopy}>
              <Text style={[styles.missionBannerLabel, { color: colors.primary }]}>Mission en cours</Text>
              <Text style={[styles.missionBannerSub, { color: colors.textSecondary }]} numberOfLines={1}>
                {activeMission.title} · {activeMission.status === "en_route" ? "En route" : "En cours"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
          </Pressable>
        )}

        {/* Search */}
        <View style={styles.searchBar}>
          <SearchBar
            placeholder="Rechercher un service…"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* Location */}
        <Pressable
          onPress={() => setLocationPickerVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Changer le lieu d'intervention"
          style={({ pressed }) => [
            styles.locationBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="location" color={colors.primary} size={18} />
          <View style={styles.locationCopy}>
            <Text style={[styles.locationLabel, { color: colors.textTertiary }]}>Intervention à</Text>
            <Text style={[styles.locationText, { color: location ? colors.text : colors.textTertiary }]}>
              {location || "Choisir une zone"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" color={colors.textTertiary} size={16} />
        </Pressable>

        {/* Categories */}
        <Text style={[styles.servicesTitle, { color: colors.text }]}>Services</Text>
        {categoriesLoading ? (
          <View style={styles.categoryGrid}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <View key={i} style={[styles.categoryCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]} />
            ))}
          </View>
        ) : (
          <View style={styles.categoryGrid}>
            {filteredCategories.map((cat) => (
              <Pressable
                key={cat.id}
                style={({ pressed }) => [
                  styles.categoryCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  pressed && styles.pressed,
                ]}
                onPress={() => navigation.navigate("RequestDetails", { categoryId: cat.id, address: location })}
              >
                <IconBadge
                  name={cat.icon as keyof typeof Ionicons.glyphMap}
                  color={colors.primary}
                  backgroundColor={colors.primarySubtle}
                  size={40}
                  iconSize={20}
                />
                <Text style={[styles.categoryName, { color: colors.text }]}>{cat.name}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* Workers */}
        <View style={styles.sectionRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Disponibles maintenant</Text>
          <StatusPill
            label={`${availableWorkers.length} en ligne`}
            variant="neutral"
            icon="radio-button-on"
          />
        </View>

        {isLoading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : filteredWorkers.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title={query ? "Aucun résultat" : "Aucun travailleur disponible"}
            description={query ? `Aucun prestataire trouvé pour "${search}".` : "Réessayez dans quelques minutes."}
          />
        ) : (
          filteredWorkers.map((worker) => (
            <Pressable
              key={worker.id}
              style={({ pressed }) => [
                styles.workerCard,
                { backgroundColor: colors.surface },
                pressed && styles.pressed,
              ]}
              onPress={() => navigation.navigate("WorkerPublicProfile", { workerId: worker.id })}
            >
              <View style={styles.workerRow}>
                <Avatar name={worker.name} size={48} />
                <View style={styles.workerCopy}>
                  <Text style={[styles.workerName, { color: colors.text }]}>{worker.name}</Text>
                  <Text style={[styles.workerMeta, { color: colors.textSecondary }]}>{worker.trade}</Text>
                  <View style={styles.workerStats}>
                    <Ionicons name="location-outline" size={12} color={colors.textTertiary} />
                    <Text style={[styles.distance, { color: colors.textTertiary }]}>
                      {worker.distanceKm > 0 ? `${worker.distanceKm} km` : "—"}
                    </Text>
                  </View>
                </View>
                <View style={styles.workerRight}>
                  <Text style={[styles.workerPrice, { color: colors.text }]}>{worker.priceHint}</Text>
                  <Ionicons name="chevron-forward" color={colors.textTertiary} size={16} />
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>

      <LocationPickerModal
        visible={locationPickerVisible}
        current={location}
        onConfirm={setLocation}
        onClose={() => setLocationPickerVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  header: {
    marginBottom: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: floatingTabHeight + floatingTabBottom + spacing.xl,
  },
  missionBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
  },
  missionBannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  missionBannerCopy: { flex: 1 },
  missionBannerLabel: { ...typography.captionStrong },
  missionBannerSub: { ...typography.caption, marginTop: 2 },
  locationBox: {
    height: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  locationCopy: { flex: 1 },
  locationLabel: { ...typography.overline },
  locationText: { ...typography.bodyMedium, marginTop: 2 },
  searchBar: { marginBottom: spacing.md },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  sectionTitle: { ...typography.h2 },
  servicesTitle: { ...typography.h2, marginBottom: spacing.sm },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
  categoryCard: {
    width: "31%",
    minHeight: 100,
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
    alignItems: "center",
  },
  categoryName: { ...typography.captionStrong, textAlign: "center" },
  workerCard: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.md,
  },
  workerRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  workerCopy: { flex: 1 },
  workerName: { ...typography.bodyMedium },
  workerMeta: { ...typography.caption, marginTop: 2 },
  workerStats: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  distance: { ...typography.caption },
  workerRight: { alignItems: "flex-end", gap: spacing.xs },
  workerPrice: {
    ...typography.captionStrong,
    textAlign: "right",
    flexShrink: 1,
  },
  pressed: { opacity: 0.85 },
});
