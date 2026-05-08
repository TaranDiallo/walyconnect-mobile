import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { RootStackParamList } from "@/core/navigation/types";
import { useWorkerPublicProfile } from "@/features/worker/hooks/useWorkerPublicProfile";
import { AppButton } from "@/shared/components/AppButton";
import { Avatar } from "@/shared/components/Avatar";
import { BackButton } from "@/shared/components/BackButton";
import { Screen } from "@/shared/components/Screen";
import { StatusPill } from "@/shared/components/StatusPill";
import { formatPhone } from "@/shared/utils/phone";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Route = RouteProp<RootStackParamList, "WorkerPublicProfile">;

export function WorkerPublicProfileScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { data, isLoading } = useWorkerPublicProfile(params.workerId);

  const phoneAvailable = !isLoading && !!data?.phone;

  function handlePhone() {
    if (!data?.phone) return;
    const number = data.phone.startsWith("+") ? data.phone : `+${data.phone}`;
    Linking.openURL(`tel:${number}`);
  }

  const configRows = data ? [
    data.baseCity
      ? { icon: "location-outline" as const, label: "Zone de base", value: data.baseCity }
      : null,
    { icon: "navigate-outline" as const, label: "Rayon d'intervention", value: `${data.serviceRadiusKm} km` },
    data.minPrice
      ? { icon: "cash-outline" as const, label: "Tarif minimum", value: `${data.minPrice.toLocaleString()} GNF` }
      : null,
  ].filter(Boolean) as { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }[] : [];

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header (fixe) ──────────────────────────── */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <BackButton onPress={() => navigation.goBack()} />
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {isLoading || !data ? "Profil travailleur" : data.name}
          </Text>
          {data?.headline ? (
            <Text style={[styles.headerSub, { color: colors.textTertiary }]} numberOfLines={1}>
              {data.headline}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={handlePhone}
          disabled={!phoneAvailable}
          style={[styles.contactBtn, { backgroundColor: colors.primarySubtle }]}
          hitSlop={8}
        >
          <Ionicons
            name="call"
            size={18}
            color={phoneAvailable ? colors.primary : colors.textTertiary}
          />
        </Pressable>
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : !data ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Profil introuvable.
          </Text>
        </View>
      ) : (
        <>
          {/* ── Contenu défilant ───────────────────── */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* ── Identité ─── */}
            <View style={styles.section}>
              <View style={styles.identityRow}>
                <Avatar name={data.name} uri={data.avatarUrl} size={64} />
                <View style={styles.identityCopy}>
                  <View style={styles.phoneRow}>
                    <Ionicons name="call-outline" size={16} color={colors.primary} />
                    <Text style={[styles.phoneText, { color: colors.text }]}>
                      {formatPhone(data.phone)}
                    </Text>
                  </View>
                  <View style={styles.statsRow}>
                    <Ionicons name="star" size={13} color={colors.rating} />
                    <Text style={[styles.statValue, { color: colors.text }]}>
                      {data.rating.toFixed(1)}
                    </Text>
                    <View style={[styles.statDot, { backgroundColor: colors.textTertiary }]} />
                    <Text style={[styles.statValue, { color: colors.text }]}>{data.completedJobs}</Text>
                    <Text style={[styles.statLabel, { color: colors.textTertiary }]}>missions</Text>
                  </View>
                </View>
                <StatusPill
                  label={data.verificationStatus === "verified" ? "Vérifié" : "Non vérifié"}
                  variant={data.verificationStatus === "verified" ? "success" : "neutral"}
                  icon={data.verificationStatus === "verified" ? "checkmark-circle" : undefined}
                />
              </View>
            </View>

            {/* ── À propos ─── */}
            {data.bio ? (
              <>
                <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
                <View style={styles.section}>
                  <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>À propos</Text>
                  <Text style={[styles.bio, { color: colors.textSecondary }]}>{data.bio}</Text>
                </View>
              </>
            ) : null}

            {/* ── Services ─── */}
            <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>Services</Text>
              {data.services.length > 0 ? (
                <View style={[styles.tagRow, { marginBottom: spacing.md }]}>
                  {data.services.map((svc) => (
                    <View key={svc} style={[styles.tag, { backgroundColor: colors.surfaceAlt }]}>
                      <Text style={[styles.tagText, { color: colors.text }]}>{svc}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {configRows.map((row, i) => (
                <View
                  key={row.label}
                  style={[
                    styles.configRow,
                    (i > 0 || data.services.length > 0) && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                  ]}
                >
                  <Ionicons name={row.icon} size={16} color={colors.primary} />
                  <Text style={[styles.configLabel, { color: colors.text }]}>{row.label}</Text>
                  <Text style={[styles.configValue, { color: colors.textSecondary }]}>{row.value}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          {/* ── CTA fixe en bas ────────────────────── */}
          <View style={[styles.ctaBar, { borderTopColor: colors.border, backgroundColor: colors.background, paddingBottom: Math.max(spacing.lg, insets.bottom) }]}>
            <AppButton
              label="Faire une demande directe"
              onPress={() =>
                navigation.navigate("RequestDetails", {
                  workerId: data.workerId,
                  workerName: data.name,
                  categoryId: data.categoryId ?? undefined,
                  workerCategoryId: data.categoryId ?? undefined,
                })
              }
            />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  loader: { marginTop: spacing.xxl },
  empty: { alignItems: "center", marginTop: spacing.xxl },
  emptyText: { ...typography.body },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: spacing.lg },
  ctaBar: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  // Header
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
  contactBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionDivider: { height: 8 },
  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  sectionLabel: { ...typography.overline, textTransform: "uppercase", marginBottom: spacing.md },

  identityRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  identityCopy: { flex: 1, gap: spacing.sm },
  phoneRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  phoneText: { ...typography.bodyMedium },
  statsRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  statValue: { ...typography.captionStrong },
  statLabel: { ...typography.caption },
  statDot: { width: 3, height: 3, borderRadius: 2 },

  bio: { ...typography.body },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  tagText: { ...typography.captionStrong },

  configRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 44,
  },
  configLabel: { flex: 1, ...typography.bodyMedium },
  configValue: { ...typography.label },

});
