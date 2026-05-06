import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { fixedWalletSummary } from "@/data/fixtures";
import { useWallet } from "@/features/worker/hooks/useWallet";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

export function WorkerWalletScreen() {
  const colors = useColors();
  const { data: wallet } = useWallet();
  const walletSummary = wallet ?? fixedWalletSummary;

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader title="Portefeuille" subtitle="Suivi de vos gains et retraits." titleAlign="left" />

      {/* Solde + méthode de retrait */}
      <Card style={styles.card}>
        <Text style={[styles.balanceLabel, { color: colors.textTertiary }]}>Solde disponible</Text>
        <Text style={[styles.balanceValue, { color: colors.text }]}>{walletSummary.balance}</Text>

        <View style={[styles.balanceDivider, { backgroundColor: colors.border }]} />

        <View style={styles.balanceMeta}>
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: colors.textTertiary }]}>En attente</Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>{walletSummary.pending}</Text>
          </View>
          <View style={[styles.metaSeparator, { backgroundColor: colors.border }]} />
          <View style={styles.metaItem}>
            <Text style={[styles.metaLabel, { color: colors.textTertiary }]}>Prochain retrait</Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>{walletSummary.nextPayout}</Text>
          </View>
        </View>

        <AppButton label="Demander un retrait" size="small" style={styles.withdrawBtn} />

        <View style={[styles.balanceDivider, { backgroundColor: colors.border }]} />

        <View style={styles.methodRow}>
          <Ionicons name="phone-portrait-outline" color={colors.textTertiary} size={18} />
          <Text style={[styles.methodText, { color: colors.text }]}>{walletSummary.payoutMethod}</Text>
          <Ionicons name="chevron-forward" color={colors.textTertiary} size={16} />
        </View>
      </Card>

      {/* Historique */}
      <Card style={styles.card}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Historique</Text>
        {walletSummary.transactions.map((tx, i) => (
          <View key={tx.id} style={[styles.transactionRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
            <View style={[styles.transactionIcon, { backgroundColor: colors.primarySubtle }]}>
              <Ionicons name="receipt-outline" color={colors.primary} size={18} />
            </View>
            <View style={styles.transactionCopy}>
              <Text style={[styles.transactionLabel, { color: colors.text }]}>{tx.label}</Text>
              <Text style={[styles.transactionDate, { color: colors.textSecondary }]}>{tx.date}</Text>
            </View>
            <View style={styles.transactionRight}>
              <Text style={[styles.amount, { color: colors.text }]}>{tx.amount}</Text>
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

  balanceLabel: {
    ...typography.overline,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: spacing.xs,
  },
  balanceValue: {
    ...typography.display,
    marginBottom: spacing.lg,
  },
  balanceDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.md,
  },
  balanceMeta: {
    flexDirection: "row",
    marginBottom: spacing.md,
  },
  metaItem: { flex: 1 },
  metaSeparator: {
    width: StyleSheet.hairlineWidth,
    marginHorizontal: spacing.md,
  },
  metaLabel: { ...typography.caption, marginBottom: spacing.xs },
  metaValue: { ...typography.label },
  withdrawBtn: { alignSelf: "stretch" },

  methodRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 36,
  },
  methodText: { flex: 1, ...typography.body },

  sectionTitle: { ...typography.h2, marginBottom: spacing.md },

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
