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
import { radii } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

export function WorkerWalletScreen() {
  const { data: wallet } = useWallet();
  const walletSummary = wallet ?? fixedWalletSummary;

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader title="Portefeuille" subtitle="Suivi des gains et retraits." />

      <Card style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Solde disponible</Text>
        <Text style={styles.balanceValue}>{walletSummary.balance}</Text>
        <View style={styles.balanceMeta}>
          <Text style={styles.metaText}>En attente : {walletSummary.pending}</Text>
          <Text style={styles.metaText}>Prochain retrait : {walletSummary.nextPayout}</Text>
        </View>
        <AppButton label="Demander un retrait" style={styles.withdrawButton} />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Méthode de retrait</Text>
        <View style={styles.row}>
          <Ionicons name="phone-portrait-outline" color={colors.text} size={20} />
          <Text style={styles.rowText}>{walletSummary.payoutMethod}</Text>
          <Ionicons name="chevron-forward" color={colors.mutedSoft} size={20} />
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Activité</Text>
        {walletSummary.transactions.map((transaction) => (
          <View key={transaction.id} style={styles.transactionRow}>
            <View style={styles.transactionIcon}>
              <Ionicons name="receipt-outline" color={colors.primary} size={18} />
            </View>
            <View style={styles.transactionCopy}>
              <Text style={styles.transactionLabel}>{transaction.label}</Text>
              <Text style={styles.transactionDate}>{transaction.date}</Text>
            </View>
            <View style={styles.transactionRight}>
              <Text style={styles.amount}>{transaction.amount}</Text>
              <StatusPill label={transaction.status} variant={transaction.status === "Payé" ? "success" : "warning"} />
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingTop: 16
  },
  balanceCard: {
    marginBottom: 12
  },
  balanceLabel: {
    color: colors.muted,
    fontWeight: "800"
  },
  balanceValue: {
    color: colors.text,
    fontSize: 34,
    fontWeight: "900",
    marginTop: 6
  },
  balanceMeta: {
    gap: 4,
    marginTop: 10,
    marginBottom: 16
  },
  metaText: {
    color: colors.muted,
    fontWeight: "700"
  },
  withdrawButton: {
    alignSelf: "stretch"
  },
  card: {
    marginBottom: 12
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text,
    marginBottom: 12
  },
  row: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  rowText: {
    flex: 1,
    color: colors.text,
    fontWeight: "800"
  },
  transactionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10
  },
  transactionIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySubtle,
    alignItems: "center",
    justifyContent: "center"
  },
  transactionCopy: {
    flex: 1
  },
  transactionLabel: {
    color: colors.text,
    fontWeight: "900"
  },
  transactionDate: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 3
  },
  transactionRight: {
    alignItems: "flex-end",
    gap: 5
  },
  amount: {
    color: colors.text,
    fontWeight: "900"
  }
});
