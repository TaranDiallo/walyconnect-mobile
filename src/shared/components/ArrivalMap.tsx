import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type ArrivalMapProps = {
  etaMinutes: number;
  distanceKm?: number;
};

const CLIENT_COORD = { latitude: 9.5925, longitude: -13.6724 };
const WORKER_COORD = { latitude: 9.6015, longitude: -13.6605 };
const MAP_REGION = {
  latitude: 9.5970,
  longitude: -13.6665,
  latitudeDelta: 0.018,
  longitudeDelta: 0.018,
};

export function ArrivalMap({ etaMinutes, distanceKm = 1.2 }: ArrivalMapProps) {
  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={MAP_REGION}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        showsScale={false}
        toolbarEnabled={false}
      >
        {/* Client home marker */}
        <Marker coordinate={CLIENT_COORD} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={styles.markerHome}>
            <Ionicons name="home" size={14} color={colors.textInverse} />
          </View>
        </Marker>

        {/* Worker marker */}
        <Marker coordinate={WORKER_COORD} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={styles.markerWorker}>
            <Ionicons name="construct" size={14} color={colors.textInverse} />
          </View>
        </Marker>

        {/* Route line */}
        <Polyline
          coordinates={[WORKER_COORD, CLIENT_COORD]}
          strokeColor={colors.primary}
          strokeWidth={3}
          lineDashPattern={[10, 5]}
        />
      </MapView>

      {/* ETA overlay — bottom of map */}
      <View style={styles.overlay}>
        <View>
          <Text style={styles.overlayLabel}>Arrivée estimée</Text>
          <Text style={styles.overlayValue}>{etaMinutes} min</Text>
        </View>
        <Text style={styles.overlaySub}>{distanceKm} km</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 280,
    borderRadius: radii.lg,
    overflow: "hidden",
    marginBottom: spacing.md,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  markerHome: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.success,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.surface,
  },
  markerWorker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.surface,
  },
  overlay: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  overlayLabel: {
    ...typography.overline,
    color: colors.textTertiary,
  },
  overlayValue: {
    ...typography.h2,
    color: colors.text,
    marginTop: spacing.xs,
  },
  overlaySub: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
