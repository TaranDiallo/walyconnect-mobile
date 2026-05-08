import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";

type LatLng = { latitude: number; longitude: number };

const DEFAULT_CENTER: LatLng = { latitude: 9.5925, longitude: -13.6724 };

function getRegion(client: LatLng | null | undefined, worker: LatLng | null | undefined) {
  const pts = [client, worker].filter(Boolean) as LatLng[];
  if (pts.length === 0) {
    return { ...DEFAULT_CENTER, latitudeDelta: 0.018, longitudeDelta: 0.018 };
  }
  if (pts.length === 1) {
    return { ...pts[0], latitudeDelta: 0.018, longitudeDelta: 0.018 };
  }
  const latMid = (pts[0].latitude + pts[1].latitude) / 2;
  const lngMid = (pts[0].longitude + pts[1].longitude) / 2;
  const latDelta = Math.max(Math.abs(pts[0].latitude - pts[1].latitude) * 2, 0.01);
  const lngDelta = Math.max(Math.abs(pts[0].longitude - pts[1].longitude) * 2, 0.01);
  return { latitude: latMid, longitude: lngMid, latitudeDelta: latDelta, longitudeDelta: lngDelta };
}

type Props = {
  workerLocation?: LatLng | null;
  clientLocation?: LatLng | null;
};

export function ArrivalMap({ workerLocation, clientLocation }: Props) {
  const region = getRegion(clientLocation, workerLocation);
  const clientCoord = clientLocation ?? DEFAULT_CENTER;

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={region}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        showsScale={false}
        toolbarEnabled={false}
      >
        <Marker coordinate={clientCoord} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={styles.markerHome}>
            <Ionicons name="home" size={14} color={colors.textInverse} />
          </View>
        </Marker>

        {workerLocation && (
          <>
            <Marker
              coordinate={workerLocation}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
            >
              <View style={styles.markerWorker}>
                <Ionicons name="construct" size={14} color={colors.textInverse} />
              </View>
            </Marker>
            <Polyline
              coordinates={[workerLocation, clientCoord]}
              strokeColor={colors.primary}
              strokeWidth={3}
              lineDashPattern={[10, 5]}
            />
          </>
        )}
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
