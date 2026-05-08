import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { formatPhone } from "@/shared/utils/phone";
import { useWallet } from "@/features/worker/hooks/useWallet";
import { useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import type { WalletTransaction } from "@/shared/types/database";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

function formatGNF(amount: number | string | null | undefined): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "— GNF";
  return `${Math.abs(Math.round(n)).toLocaleString("fr-FR")} GNF`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - d.getTime()) / 86_400_000);
  if (diffDays === 0) return "Aujourd'hui";
  if (diffDays === 1) return "Hier";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function TransactionRow({
  tx,
  showDivider,
}: {
  tx: WalletTransaction;
  showDivider: boolean;
}) {
  const colors = useColors();

  const isDebit = tx.amount_gnf < 0;
  const isWithdrawal = tx.type === "withdrawal";

  const iconName: keyof typeof Ionicons.glyphMap = isWithdrawal
    ? "arrow-up-outline"
    : tx.type === "bonus"
    ? "gift-outline"
    : tx.type === "adjustment"
    ? "swap-horizontal-outline"
    : "receipt-outline";

  const statusVariant =
    tx.status === "completed"
      ? "success"
      : tx.status === "pending"
      ? "warning"
      : tx.status === "failed" || tx.status === "cancelled"
      ? "danger"
      : "neutral";

  const statusLabel =
    tx.status === "completed"
      ? "Payé"
      : tx.status === "pending"
      ? "En attente"
      : tx.status === "failed"
      ? "Échoué"
      : "Annulé";

  return (
    <View
      style={[
        styles.transactionRow,
        showDivider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
      ]}
    >
      <View style={[styles.transactionIcon, { backgroundColor: isWithdrawal ? colors.surfaceAlt : colors.primarySubtle }]}>
        <Ionicons
          name={iconName}
          color={isWithdrawal ? colors.textSecondary : colors.primary}
          size={18}
        />
      </View>
      <View style={styles.transactionCopy}>
        <Text style={[styles.transactionLabel, { color: colors.text }]}>{tx.label}</Text>
        <Text style={[styles.transactionDate, { color: colors.textSecondary }]}>
          {formatDate(tx.created_at)}
          {tx.reference ? ` · ${tx.reference}` : ""}
        </Text>
      </View>
      <View style={styles.transactionRight}>
        <Text
          style={[
            styles.amount,
            { color: isDebit ? colors.danger : colors.text },
          ]}
        >
          {isDebit ? "−" : "+"}{formatGNF(tx.amount_gnf)}
        </Text>
        <StatusPill label={statusLabel} variant={statusVariant} />
      </View>
    </View>
  );
}

export function WorkerWalletScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const colors = useColors();
  const { data: wallet, isLoading } = useWallet();
  const { data: workerProfile } = useWorkerProfile();

  const payoutMethodLabel = workerProfile?.payment_method
    ? workerProfile.payment_number
      ? `${workerProfile.payment_method} · ${formatPhone(workerProfile.payment_number)}`
      : workerProfile.payment_method
    : "Mode de paiement non défini";

  const payoutMethodIcon: keyof typeof Ionicons.glyphMap =
    workerProfile?.payment_method === "Paycard"
      ? "card-outline"
      : workerProfile?.payment_method === "Espèces"
        ? "cash-outline"
        : "phone-portrait-outline";

  const transactions = wallet?.transactions ?? [];

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader title="Portefeuille" subtitle="Suivi de vos gains et retraits." titleAlign="left" />

      {/* ── Solde (fixe) ─────────────────────────────── */}
      <Card style={styles.balanceCard} padding={spacing.md}>
        <View style={styles.balanceHeader}>
          <Text style={[styles.balanceLabel, { color: colors.textTertiary }]}>Solde disponible</Text>
          <AppButton label="Demander un retrait" size="small" style={styles.withdrawBtn} />
        </View>
        {isLoading ? (
          <View style={[styles.balanceSkeleton, { backgroundColor: colors.surfaceAlt }]} />
        ) : (
          <Text style={[styles.balanceValue, { color: colors.text }]}>
            {formatGNF(wallet?.balance_gnf ?? 0)}
          </Text>
        )}

        <View style={[styles.balanceDivider, { backgroundColor: colors.border }]} />

        <View style={styles.balanceMeta}>
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: colors.textTertiary }]}>En attente</Text>
            {isLoading ? (
              <View style={[styles.metaSkeleton, { backgroundColor: colors.surfaceAlt }]} />
            ) : (
              <Text style={[styles.metaValue, { color: colors.text }]}>
                {formatGNF(wallet?.pending_gnf ?? 0)}
              </Text>
            )}
          </View>
          <View style={[styles.metaSeparator, { backgroundColor: colors.border }]} />
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: colors.textTertiary }]}>Transactions</Text>
            {isLoading ? (
              <View style={[styles.metaSkeleton, { backgroundColor: colors.surfaceAlt }]} />
            ) : (
              <Text style={[styles.metaValue, { color: colors.text }]}>
                {transactions.length}
              </Text>
            )}
          </View>
        </View>

        <View style={[styles.balanceDivider, { backgroundColor: colors.border }]} />

        <Pressable
          onPress={() => navigation.navigate("EditWorkerProfile")}
          style={({ pressed }) => [styles.methodRow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Modifier le mode de paiement"
        >
          <Ionicons name={payoutMethodIcon} color={colors.textTertiary} size={18} />
          <Text style={[styles.methodText, { color: colors.text }]}>{payoutMethodLabel}</Text>
          <View style={[styles.editTile, { backgroundColor: colors.primarySubtle }]}>
            <Ionicons name="create" color={colors.primary} size={22} />
          </View>
        </Pressable>
      </Card>

      {/* ── Historique (card fixe, contenu défilant) ──── */}
      <Card style={styles.historyCard} padding={0}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Historique</Text>
        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            isLoading ? (
              <ActivityIndicator size="small" color={colors.primary} style={styles.loader} />
            ) : (
              <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
                Aucune transaction pour l'instant.
              </Text>
            )
          }
          renderItem={({ item, index }) => (
            <View style={styles.listRow}>
              <TransactionRow tx={item} showDivider={index > 0} />
            </View>
          )}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  balanceCard: { marginBottom: spacing.md, flexShrink: 0 },
  historyCard: { flex: 1, overflow: "hidden" },
  sectionTitle: { ...typography.h2, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  listRow: { paddingHorizontal: spacing.lg },
  listContent: { paddingBottom: spacing.xxl },
  emptyText: { ...typography.body, textAlign: "center", paddingVertical: spacing.lg },
  loader: { paddingVertical: spacing.lg },

  balanceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
  },
  balanceLabel: {
    ...typography.overline,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  withdrawBtn: { flexShrink: 0 },
  balanceValue: {
    ...typography.display,
    marginBottom: spacing.sm,
  },
  balanceSkeleton: {
    height: 36,
    width: 180,
    borderRadius: radii.sm,
    marginBottom: spacing.sm,
  },
  balanceDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.sm,
  },
  balanceMeta: {
    flexDirection: "row",
    marginBottom: spacing.xs,
  },
  metaItem: { flex: 1 },
  metaSeparator: {
    width: StyleSheet.hairlineWidth,
    marginHorizontal: spacing.md,
  },
  metaLabel: { ...typography.caption, marginBottom: 2 },
  metaValue: { ...typography.label },
  metaSkeleton: {
    height: 14,
    width: 80,
    borderRadius: radii.xs,
  },
  methodRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 28,
  },
  editTile: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.75 },
  methodText: { flex: 1, ...typography.body },

  transactionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  transactionIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  transactionCopy: { flex: 1 },
  transactionLabel: { ...typography.bodyMedium },
  transactionDate: { ...typography.caption, marginTop: spacing.xs },
  transactionRight: { alignItems: "flex-end", gap: spacing.xs },
  amount: { ...typography.label },
});
