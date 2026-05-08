import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useExpressAvailability } from "@/features/worker/hooks/useExpressAvailability";
import { useRequestDetail } from "@/features/worker/hooks/useRequestDetail";
import { useRespondToAssignment } from "@/features/worker/hooks/useRespondToAssignment";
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
type Route = RouteProp<RootStackParamList, "WorkerRequestDetail">;

const URGENCY_VARIANT: Record<string, "danger" | "warning" | "neutral"> = {
  "Maintenant": "danger",
  "Aujourd'hui": "warning",
  "Planifié": "neutral",
};

export function WorkerRequestDetailScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const colors = useColors();
  const respondToAssignment = useRespondToAssignment();
  const expressAvailability = useExpressAvailability();

  const { requestId, assignmentId, title, category, address, urgency, budget, distanceKm, isDirect } = params;
  const { data: detail, isLoading } = useRequestDetail(requestId);

  function handlePhone() {
    if (!detail?.clientPhone) return;
    const number = detail.clientPhone.startsWith("+")
      ? detail.clientPhone
      : `+${detail.clientPhone}`;
    Linking.openURL(`tel:${number}`);
  }

  function handleChat() {
    navigation.navigate("MissionChat", { requestId, source: "worker" });
  }

  const phoneAvailable = !isLoading && !!detail?.clientPhone;

  return (
    <Screen>
      {/* ── Header ─────────────────────────────────── */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <BackButton onPress={() => navigation.goBack()} />
        <View style={styles.headerCenter}>
          <Text style={[styles.headerEyebrow, { color: colors.textTertiary }]}>
            {category.toUpperCase()}
          </Text>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable
            onPress={handleChat}
            style={[styles.contactBtn, { backgroundColor: colors.primarySubtle }]}
            hitSlop={8}
          >
            <Ionicons name="chatbubble" size={18} color={colors.primary} />
          </Pressable>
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
      </View>

      {/* ── Actions (fixed, juste après le header) ─── */}
      <View style={[styles.actionsBar, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        {isDirect ? (
          <View style={styles.actionsRow}>
            <AppButton
              label="Accepter"
              size="small"
              loading={respondToAssignment.isPending}
              style={styles.actionFlex}
              onPress={() =>
                respondToAssignment.mutate(
                  { assignmentId, response: "accepted" },
                  {
                    onSuccess: () =>
                      navigation.navigate("MissionTracking", { requestId, source: "worker" }),
                  }
                )
              }
            />
            <AppButton
              label="Refuser"
              variant="outline"
              size="small"
              loading={respondToAssignment.isPending}
              style={styles.actionFlex}
              onPress={() =>
                respondToAssignment.mutate(
                  { assignmentId, response: "declined" },
                  { onSuccess: () => navigation.goBack() }
                )
              }
            />
          </View>
        ) : (
          <AppButton
            label="Je suis disponible"
            loading={expressAvailability.isPending}
            onPress={() =>
              expressAvailability.mutate(assignmentId, {
                onSuccess: () => navigation.goBack(),
              })
            }
          />
        )}
      </View>

      {/* ── Scrollable content ─────────────────────── */}
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Location row */}
        <View style={[styles.locationRow, { borderBottomColor: colors.border }]}>
          <Ionicons name="location-outline" size={15} color={colors.primary} />
          <Text style={[styles.locationText, { color: colors.text }]} numberOfLines={1}>
            {address}
          </Text>
          <Text style={[styles.distanceText, { color: colors.textSecondary }]}>{distanceKm} km</Text>
        </View>

        {/* ── Section: Demandeur ───────────────────── */}
        <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>Demandeur</Text>
          <View style={styles.clientRow}>
            <Avatar name={detail?.clientName ?? ""} uri={detail?.clientAvatar} size={44} />
            <View style={styles.clientText}>
              {isLoading ? (
                <>
                  <View style={[styles.skeletonLine, { width: 130, backgroundColor: colors.surfaceAlt }]} />
                  <View style={[styles.skeletonLine, { width: 100, marginTop: 6, backgroundColor: colors.surfaceAlt }]} />
                </>
              ) : (
                <>
                  <Text style={[styles.clientName, { color: colors.text }]}>{detail?.clientName ?? "—"}</Text>
                  {detail?.clientPhone ? (
                    <Text style={[styles.clientPhone, { color: colors.textSecondary }]}>{formatPhone(detail.clientPhone)}</Text>
                  ) : null}
                </>
              )}
            </View>
          </View>
        </View>

        {/* ── Section: Prestation ─────────────────── */}
        <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>Prestation</Text>

          {/* Urgence */}
          <View style={styles.detailRow}>
            <Ionicons name="flash-outline" size={15} color={colors.primary} style={styles.detailIcon} />
            <View style={styles.detailBody}>
              <Text style={[styles.detailLabel, { color: colors.textTertiary }]}>Urgence</Text>
            </View>
            <StatusPill label={urgency} variant={URGENCY_VARIANT[urgency] ?? "neutral"} />
          </View>

          <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />

          {/* Budget */}
          <View style={styles.detailRow}>
            <Ionicons name="cash-outline" size={15} color={colors.primary} style={styles.detailIcon} />
            <View style={styles.detailBody}>
              <Text style={[styles.detailLabel, { color: colors.textTertiary }]}>Budget estimé</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{budget}</Text>
            </View>
          </View>

          {detail?.description ? (
            <>
              <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />
              <View style={styles.detailRow}>
                <Ionicons name="document-text-outline" size={15} color={colors.primary} style={styles.detailIcon} />
                <View style={styles.detailBody}>
                  <Text style={[styles.detailLabel, { color: colors.textTertiary }]}>Description</Text>
                  <Text style={[styles.detailValue, { color: colors.text }]}>{detail.description}</Text>
                </View>
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 2,
    paddingRight: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCenter: { flex: 1 },
  headerEyebrow: { ...typography.overline, marginBottom: 1 },
  headerTitle: { ...typography.h3 },
  headerRight: { flexDirection: "row", gap: spacing.sm },
  contactBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },

  actionsBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionsRow: { flexDirection: "row", gap: spacing.md },
  actionFlex: { flex: 1 },

  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  locationText: { ...typography.bodyMedium, flex: 1 },
  distanceText: { ...typography.captionStrong, flexShrink: 0 },

  sectionDivider: { height: 8 },
  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  sectionLabel: { ...typography.overline, textTransform: "uppercase", marginBottom: spacing.md },

  clientRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  clientText: { flex: 1 },
  clientName: { ...typography.bodyMedium },
  clientPhone: { ...typography.caption, marginTop: 2 },
  skeletonLine: { height: 12, borderRadius: radii.xs },

  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  detailIcon: { marginTop: 2, width: 20, textAlign: "center" },
  detailBody: { flex: 1 },
  detailLabel: { ...typography.overline, marginBottom: 3 },
  detailValue: { ...typography.bodyMedium },
  rowDivider: { height: StyleSheet.hairlineWidth },
});
