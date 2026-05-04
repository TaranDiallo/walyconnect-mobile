import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNearbyWorkers } from "@/features/client/hooks/useNearbyWorkers";
import { useServiceCategories } from "@/features/client/hooks/useServiceCategories";
import { useAuth } from "@/core/auth/AuthProvider";
import { useRequireEmailConfirmed } from "@/core/auth";
import { useTabBarScrollHandler } from "@/core/navigation/TabBarContext";
import type { RootStackParamList } from "@/core/navigation/types";
import { Avatar } from "@/shared/components/Avatar";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { EmptyState } from "@/shared/components/EmptyState";
import { IconBadge } from "@/shared/components/IconBadge";
import { Input } from "@/shared/components/Input";
import { EmailConfirmationBanner } from "@/shared/components/EmailConfirmationBanner";
import { Screen } from "@/shared/components/Screen";
import { SkeletonCard } from "@/shared/components/Skeleton";
import { StatusPill } from "@/shared/components/StatusPill";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function ClientHomeScreen() {
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const [search, setSearch] = useState("");

  const { data: workers, isLoading } = useNearbyWorkers();
  const { data: categories } = useServiceCategories();
  const availableWorkers = (workers ?? []).filter((w) => w.available);

  const firstName = (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ?? "Alpha";
  const onScroll = useTabBarScrollHandler();
  const requireEmailConfirmed = useRequireEmailConfirmed();

  return (
    <Screen contentStyle={styles.screen} floatingTabBar onScroll={onScroll} banner={<EmailConfirmationBanner />}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Bonjour {firstName}</Text>
          <Text style={styles.title}>De quoi avez-vous besoin ?</Text>
        </View>
        <Avatar name={user?.user_metadata?.full_name as string ?? firstName} size={42} />
      </View>

      {/* Location */}
      <Pressable style={({ pressed }) => [styles.locationBox, pressed && styles.pressed]}>
        <Ionicons name="location" color={colors.primary} size={20} />
        <View style={styles.locationCopy}>
          <Text style={styles.locationLabel}>Intervention à</Text>
          <Text style={styles.locationText}>Nongo, Conakry</Text>
        </View>
        <Ionicons name="chevron-forward" color={colors.textTertiary} size={18} />
      </Pressable>

      {/* Search */}
      <Input
        placeholder="Rechercher un service…"
        value={search}
        onChangeText={setSearch}
        style={styles.searchInput}
      />

      {/* Categories */}
      <Text style={[styles.sectionTitle, { marginBottom: spacing.md }]}>Services</Text>
      <View style={styles.categoryGrid}>
        {(categories ?? []).map((cat) => (
          <Pressable
            key={cat.id}
            style={({ pressed }) => [styles.categoryCard, pressed && styles.pressed]}
            onPress={() => requireEmailConfirmed(() => navigation.navigate("RequestDetails", { categoryId: cat.id }))}
          >
            <IconBadge
              name={cat.icon as keyof typeof Ionicons.glyphMap}
              color={colors.primary}
              backgroundColor={colors.primarySubtle}
              size={40}
              iconSize={20}
            />
            <Text style={styles.categoryName}>{cat.name}</Text>
            <Text style={styles.categoryDesc}>{cat.description}</Text>
          </Pressable>
        ))}
      </View>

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
          <Card key={worker.id} variant="elevated" style={styles.workerCard}>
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
              <Text style={styles.workerPrice}>{worker.priceHint}</Text>
            </View>
            <AppButton
              label="Réserver"
              onPress={() => requireEmailConfirmed(() => navigation.navigate("RequestDetails", { workerId: worker.id }))}
              style={styles.workerButton}
            />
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
  searchInput: { height: 50, marginBottom: spacing.xxl, borderRadius: radii.md },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  sectionTitle: { ...typography.h2, color: colors.text },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: spacing.xxl,
  },
  categoryCard: {
    width: "31%",
    minHeight: 100,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: spacing.sm,
  },
  categoryName: { ...typography.captionStrong, color: colors.text },
  categoryDesc: { ...typography.caption, color: colors.textTertiary },
  workerCard: { marginBottom: spacing.md },
  workerRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  workerCopy: { flex: 1 },
  workerName: { ...typography.bodyMedium, color: colors.text },
  workerMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  workerStats: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  rating: { ...typography.captionStrong, color: colors.text },
  dot: { color: colors.textTertiary },
  distance: { ...typography.caption, color: colors.textTertiary },
  workerPrice: {
    ...typography.captionStrong,
    color: colors.text,
    maxWidth: 90,
    textAlign: "right",
  },
  workerButton: { marginTop: spacing.md },
  pressed: { opacity: 0.75 },
});
