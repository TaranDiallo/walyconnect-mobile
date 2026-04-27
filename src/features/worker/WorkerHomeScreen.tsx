import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { incomingRequests } from "@/data/marketplace";
import { colors } from "@/shared/theme/colors";
import { typography } from "@/shared/theme/typography";

export function WorkerHomeScreen() {
  const navigation = useNavigation<any>();
  const [available, setAvailable] = useState(true);

  return (
    <Screen contentStyle={styles.screen}>
      <ScreenHeader
        title="Demandes"
        subtitle="Ratoma · Rayon 8 km"
        right={<StatusPill label={available ? "Disponible" : "Hors ligne"} variant={available ? "success" : "neutral"} />}
      />

      <Card style={styles.availabilityCard}>
        <View style={styles.availabilityRow}>
          <View style={styles.availabilityCopy}>
            <Text style={styles.cardTitle}>Recevoir des demandes</Text>
            <Text style={styles.cardText}>Activez votre disponibilité quand vous pouvez intervenir.</Text>
          </View>
          <Switch
            value={available}
            onValueChange={setAvailable}
            trackColor={{ false: colors.border, true: colors.primarySubtle }}
            thumbColor={available ? colors.primary : colors.mutedSoft}
          />
        </View>
      </Card>

      <Text style={styles.sectionTitle}>Proches de vous</Text>

      {incomingRequests.map((request) => (
        <Card key={request.id} style={styles.requestCard}>
          <View style={styles.requestTop}>
            <View style={styles.requestCopy}>
              <Text style={styles.requestTitle}>{request.title}</Text>
              <Text style={styles.requestMeta}>{request.category} · {request.address}</Text>
            </View>
            <Text style={styles.distance}>{request.distanceKm} km</Text>
          </View>

          <View style={styles.priceRow}>
            <Ionicons name="cash-outline" color={colors.muted} size={17} />
            <Text style={styles.priceText}>{request.budget}</Text>
          </View>

          <View style={styles.actions}>
            <AppButton label="Refuser" variant="outline" style={styles.actionButton} />
            <AppButton
              label="Accepter"
              style={styles.actionButton}
              onPress={() => navigation.navigate("MissionTracking", { source: "worker" })}
            />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingTop: 16
  },
  availabilityCard: {
    marginBottom: 24
  },
  availabilityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  availabilityCopy: {
    flex: 1
  },
  cardTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900"
  },
  cardText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text,
    marginBottom: 12
  },
  requestCard: {
    marginBottom: 12
  },
  requestTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12
  },
  requestCopy: {
    flex: 1
  },
  requestTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "900"
  },
  requestMeta: {
    color: colors.muted,
    marginTop: 4
  },
  distance: {
    color: colors.text,
    fontWeight: "900"
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14
  },
  priceText: {
    color: colors.text,
    fontWeight: "800"
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16
  },
  actionButton: {
    flex: 1
  }
});
