import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type ArrivalMapProps = {
  etaMinutes: number;
  distanceKm?: number;
};

export function ArrivalMap({ etaMinutes, distanceKm = 1.2 }: ArrivalMapProps) {
  return (
    <View style={styles.map}>
      <View style={[styles.street, styles.streetOne]} />
      <View style={[styles.street, styles.streetTwo]} />
      <View style={[styles.street, styles.streetThree]} />
      <View style={styles.route} />

      <View style={[styles.pin, styles.clientPin]}>
        <Ionicons name="home" color={colors.white} size={14} />
      </View>
      <View style={[styles.pin, styles.workerPin]}>
        <Ionicons name="construct" color={colors.white} size={14} />
      </View>

      <View style={styles.info}>
        <Text style={styles.infoLabel}>Arrivée</Text>
        <Text style={styles.infoValue}>{etaMinutes} min · {distanceKm} km</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    height: 230,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceAlt,
    overflow: "hidden",
    marginBottom: spacing.md
  },
  street: {
    position: "absolute",
    height: 8,
    borderRadius: 99,
    backgroundColor: colors.white,
    opacity: 0.9
  },
  streetOne: {
    width: 320,
    top: 54,
    left: -24,
    transform: [{ rotate: "-16deg" }]
  },
  streetTwo: {
    width: 280,
    top: 132,
    right: -36,
    transform: [{ rotate: "18deg" }]
  },
  streetThree: {
    width: 210,
    bottom: 38,
    left: 34,
    transform: [{ rotate: "-9deg" }]
  },
  route: {
    position: "absolute",
    width: 212,
    height: 5,
    borderRadius: 99,
    backgroundColor: colors.primary,
    left: 64,
    top: 112,
    transform: [{ rotate: "-18deg" }]
  },
  pin: {
    position: "absolute",
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary
  },
  clientPin: {
    left: 58,
    bottom: 62
  },
  workerPin: {
    right: 70,
    top: 64
  },
  info: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 14,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md
  },
  infoLabel: {
    ...typography.overline,
    color: colors.textTertiary
  },
  infoValue: {
    ...typography.h2,
    color: colors.text,
    marginTop: spacing.xs
  }
});
