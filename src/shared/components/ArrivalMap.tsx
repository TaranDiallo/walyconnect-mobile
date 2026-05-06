import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";

const CLIENT_COORD = { latitude: 9.5925, longitude: -13.6724 };
const WORKER_COORD = { latitude: 9.6015, longitude: -13.6605 };
const MAP_REGION = {
  latitude: 9.5970,
  longitude: -13.6665,
  latitudeDelta: 0.018,
  longitudeDelta: 0.018,
};

export function ArrivalMap() {
  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={MAP_REGION}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        showsScale={false}
        toolbarEnabled={false}
      >
        <Marker coordinate={CLIENT_COORD} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={styles.markerHome}>
            <Ionicons name="home" size={14} color={colors.textInverse} />
          </View>
        </Marker>

        <Marker coordinate={WORKER_COORD} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={styles.markerWorker}>
            <Ionicons name="construct" size={14} color={colors.textInverse} />
          </View>
        </Marker>

        <Polyline
          coordinates={[WORKER_COORD, CLIENT_COORD]}
          strokeColor={colors.primary}
          strokeWidth={3}
          lineDashPattern={[10, 5]}
        />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 320,
    borderRadius: radii.lg,
    overflow: "hidden",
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
});
