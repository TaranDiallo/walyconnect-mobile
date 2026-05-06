import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { fixedWalletSummary } from "@/data/fixtures";
import { useWallet } from "@/features/worker/hooks/useWallet";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

export function WorkerWalletScreen() {
  const { data: wallet } = useWallet();
  const walletSummary = wallet ?? fixedWalletSummary;

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader title="Portefeuille" titleAlign="left" />

      {/* Balance */}
      <Card style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Solde disponible</Text>
        <Text style={styles.balanceValue}>{walletSummary.balance}</Text>

        <View style={styles.balanceDivider} />

        <View style={styles.balanceMeta}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>En attente</Text>
            <Text style={styles.metaValue}>{walletSummary.pending}</Text>
          </View>
          <View style={styles.metaSeparator} />
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Prochain retrait</Text>
            <Text style={styles.metaValue}>{walletSummary.nextPayout}</Text>
          </View>
        </View>

        <AppButton label="Demander un retrait" style={styles.withdrawBtn} />
      </Card>

      {/* Payout method */}
      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Méthode de retrait</Text>
        <View style={styles.methodRow}>
          <Ionicons name="phone-portrait-outline" color={colors.textTertiary} size={20} />
          <Text style={styles.methodText}>{walletSummary.payoutMethod}</Text>
          <Ionicons name="chevron-forward" color={colors.textTertiary} size={20} />
        </View>
      </Card>

      {/* Transactions */}
      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Activité</Text>
        {walletSummary.transactions.map((tx, i) => (
          <View key={tx.id} style={[styles.transactionRow, i > 0 && styles.transactionRowBorder]}>
            <View style={styles.transactionIcon}>
              <Ionicons name="receipt-outline" color={colors.primary} size={18} />
            </View>
            <View style={styles.transactionCopy}>
              <Text style={styles.transactionLabel}>{tx.label}</Text>
              <Text style={styles.transactionDate}>{tx.date}</Text>
            </View>
            <View style={styles.transactionRight}>
              <Text style={styles.amount}>{tx.amount}</Text>
              <StatusPill
                label={tx.status}
                variant={tx.status === "Payé" ? "success" : "warning"}
              />
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  card: { marginBottom: spacing.md },

  // ── Balance card ─────────────────────────────────────────────────────────────
  balanceCard: { marginBottom: spacing.md },
  balanceLabel: {
    ...typography.overline,
    color: colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: spacing.xs,
  },
  balanceValue: {
    ...typography.display,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  balanceDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  balanceMeta: {
    flexDirection: "row",
    marginBottom: spacing.lg,
  },
  metaItem: { flex: 1 },
  metaSeparator: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  metaLabel: { ...typography.caption, color: colors.textTertiary, marginBottom: spacing.xs },
  metaValue: { ...typography.label, color: colors.text },
  withdrawBtn: { alignSelf: "stretch" },

  // ── Method ───────────────────────────────────────────────────────────────────
  sectionTitle: { ...typography.h2, color: colors.text, marginBottom: spacing.md },
  methodRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  methodText: { flex: 1, ...typography.bodyMedium, color: colors.text },

  // ── Transactions ─────────────────────────────────────────────────────────────
  transactionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  transactionRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  transactionIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  transactionCopy: { flex: 1 },
  transactionLabel: { ...typography.bodyMedium, color: colors.text },
  transactionDate: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  transactionRight: { alignItems: "flex-end", gap: spacing.xs },
  amount: { ...typography.label, color: colors.text },
});
