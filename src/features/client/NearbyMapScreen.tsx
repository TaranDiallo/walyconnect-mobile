import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as Location from "expo-location";
import { useRef, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { Callout, Circle, Marker, type Camera } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fixedServiceCategories, type WorkerPreview } from "@/data/fixtures";
import { useNearbyWorkers } from "@/features/client/hooks/useNearbyWorkers";
import { useServiceCategories } from "@/features/client/hooks/useServiceCategories";
import { LocationPickerModal } from "@/features/client/components/LocationPickerModal";
import { Avatar } from "@/shared/components/Avatar";
import { BackButton } from "@/shared/components/BackButton";
import { useColors } from "@/shared/theme/ThemeContext";
import { colors as themeColors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";
import type { RootStackParamList } from "@/core/navigation/types";

type Nav = NativeStackNavigationProp<RootStackParamList>;
type MapRoute = RouteProp<RootStackParamList, "NearbyMap">;

const DEFAULT_CENTER = { latitude: 9.537, longitude: -13.6773 };
const RADIUS_M = 2000;
const INITIAL_REGION = { ...DEFAULT_CENTER, latitudeDelta: 0.045, longitudeDelta: 0.045 };

// Known Conakry / Guinea locations for reliable demo-mode centering
const KNOWN_COORDS: Array<{ key: string; coords: { latitude: number; longitude: number } }> = [
  { key: "kaloum",    coords: { latitude: 9.537,  longitude: -13.677 } },
  { key: "almamya",  coords: { latitude: 9.539,  longitude: -13.676 } },
  { key: "conakry",  coords: { latitude: 9.537,  longitude: -13.677 } },
  { key: "ratoma",   coords: { latitude: 9.570,  longitude: -13.622 } },
  { key: "nongo",    coords: { latitude: 9.583,  longitude: -13.583 } },
  { key: "kipe",     coords: { latitude: 9.557,  longitude: -13.608 } },
  { key: "kipé",     coords: { latitude: 9.557,  longitude: -13.608 } },
  { key: "matoto",   coords: { latitude: 9.614,  longitude: -13.608 } },
  { key: "dixinn",   coords: { latitude: 9.550,  longitude: -13.660 } },
  { key: "lambanyi", coords: { latitude: 9.602,  longitude: -13.633 } },
  { key: "kindia",   coords: { latitude: 10.065, longitude: -12.866 } },
  { key: "labe",     coords: { latitude: 11.318, longitude: -12.289 } },
  { key: "labé",     coords: { latitude: 11.318, longitude: -12.289 } },
  { key: "kankan",   coords: { latitude: 10.384, longitude: -9.306  } },
  { key: "mamou",    coords: { latitude: 10.376, longitude: -12.083 } },
  { key: "boke",     coords: { latitude: 10.932, longitude: -14.299 } },
  { key: "boké",     coords: { latitude: 10.932, longitude: -14.299 } },
  { key: "nzerekore",coords: { latitude: 7.756,  longitude: -8.824  } },
  { key: "siguiri",  coords: { latitude: 11.415, longitude: -9.167  } },
];

function normalizeKey(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(",")[0]
    .trim();
}

function findKnownCoords(loc: string) {
  const key = normalizeKey(loc);
  return KNOWN_COORDS.find((e) => normalizeKey(e.key) === key || key.includes(normalizeKey(e.key)) || normalizeKey(e.key).includes(key))?.coords ?? null;
}

function workerCoord(
  w: WorkerPreview,
  idx: number,
  centerLat: number,
  centerLng: number,
): { latitude: number; longitude: number } {
  // Use real coords from Supabase RPC when available
  if (w.latitude != null && w.longitude != null) {
    return { latitude: w.latitude, longitude: w.longitude };
  }
  // Fallback: radial placement for demo mode
  const angle = (idx * 137.5 * Math.PI) / 180;
  const deg = w.distanceKm / 111;
  return {
    latitude: centerLat + deg * Math.cos(angle),
    longitude: centerLng + deg * Math.sin(angle),
  };
}

function categoryIcon(categoryId?: string): keyof typeof Ionicons.glyphMap {
  const cat = fixedServiceCategories.find((c) => c.id === categoryId);
  return `${cat?.icon ?? "construct"}-outline` as keyof typeof Ionicons.glyphMap;
}

function WorkerPin({ worker, selected }: { worker: WorkerPreview; selected: boolean }) {
  return (
    <View style={pinStyles.wrap}>
      <View style={[pinStyles.circle, selected && pinStyles.circleSelected]}>
        <Ionicons
          name={categoryIcon(worker.categoryId)}
          size={18}
          color={selected ? themeColors.white : themeColors.primary}
        />
      </View>
      <View style={[pinStyles.dot, selected && pinStyles.dotSelected]} />
    </View>
  );
}

const pinStyles = StyleSheet.create({
  wrap: { alignItems: "center" },
  circle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: themeColors.white,
    borderWidth: 2,
    borderColor: themeColors.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  circleSelected: { backgroundColor: themeColors.primary },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: themeColors.primary,
    marginTop: -2,
  },
  dotSelected: { backgroundColor: themeColors.primaryDark },
});

export function NearbyMapScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<MapRoute>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);

  const { data: workers } = useNearbyWorkers();
  const { data: categories } = useServiceCategories();

  const [location, setLocation] = useState(route.params?.location ?? "");
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  const [mapRegion, setMapRegion] = useState(INITIAL_REGION);
  const [locationPickerVisible, setLocationPickerVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedWorker, setSelectedWorker] = useState<WorkerPreview | null>(null);

  const allCategories = [{ id: "all", name: "Tous" }, ...(categories ?? [])];
  const radiusKm = RADIUS_M / 1000;
  const availableWorkers = (workers ?? []).filter((w) => w.available && w.distanceKm <= radiusKm);
  const filteredWorkers =
    selectedCategory === "all"
      ? availableWorkers
      : availableWorkers.filter((w) => w.categoryId === selectedCategory);

  // ── Location confirm ──────────────────────────────────────────
  const handleLocationConfirm = async (loc: string, coords?: { latitude: number; longitude: number }) => {
    setLocation(loc);
    setLocationPickerVisible(false);

    const target = coords ?? findKnownCoords(loc) ?? await (async () => {
      try {
        const results = await Location.geocodeAsync(`${loc}, Guinée`);
        if (results.length > 0) return { latitude: results[0].latitude, longitude: results[0].longitude };
      } catch {}
      return null;
    })();

    if (target) {
      const newRegion = { ...target, latitudeDelta: 0.045, longitudeDelta: 0.045 };
      setMapCenter(target);
      setMapRegion(newRegion);
      mapRef.current?.animateToRegion(newRegion, 500);
    }
  };

  // ── Map controls ──────────────────────────────────────────────
  const handleZoomIn = () => {
    const next = {
      latitude: mapRegion.latitude,
      longitude: mapRegion.longitude,
      latitudeDelta: mapRegion.latitudeDelta / 2,
      longitudeDelta: mapRegion.longitudeDelta / 2,
    };
    setMapRegion(next);
    mapRef.current?.animateToRegion(next, 300);
  };

  const handleCenterOnUser = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Localisation", "Permission refusée.");
      return;
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    mapRef.current?.animateToRegion(
      { latitude: pos.coords.latitude, longitude: pos.coords.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 },
      400
    );
  };

  // ── Worker actions ─────────────────────────────────────────────
  const handleMessage = (worker: WorkerPreview) => {
    Alert.alert(
      "Messagerie",
      `La messagerie avec ${worker.name} sera disponible après l'acceptation d'une mission.`,
      [{ text: "OK" }]
    );
  };

  const handleCall = (worker: WorkerPreview) => {
    Alert.alert(
      `Appeler ${worker.name}`,
      "Le numéro de téléphone est disponible après l'acceptation d'une mission.",
      [{ text: "OK" }]
    );
  };

  return (
    <View style={styles.root}>
      {/* ── Carte ── */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={INITIAL_REGION}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        showsScale={false}
        toolbarEnabled={false}
        onPress={() => setSelectedWorker(null)}
        onRegionChangeComplete={(region) => setMapRegion(region)}
      >
        <Circle
          center={mapCenter}
          radius={RADIUS_M}
          strokeColor="rgba(19,109,180,0.45)"
          strokeWidth={1.5}
          fillColor="rgba(19,109,180,0.05)"
        />
        {filteredWorkers.map((worker, i) => {
          const coord = workerCoord(worker, i, DEFAULT_CENTER.latitude, DEFAULT_CENTER.longitude);
          const selected = selectedWorker?.id === worker.id;
          return (
            <Marker
              key={worker.id}
              coordinate={coord}
              tracksViewChanges={selected}
              onPress={() => setSelectedWorker(worker)}
            >
              <WorkerPin worker={worker} selected={selected} />
              {selected && (
                <Callout tooltip onPress={() => {}}>
                  <View style={[calloutStyles.bubble, { backgroundColor: colors.surface }]}>
                    <View style={[calloutStyles.avatar, { backgroundColor: colors.primary }]}>
                      <Text style={calloutStyles.avatarText}>
                        {worker.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <View>
                      <Text style={[calloutStyles.trade, { color: colors.text }]}>{worker.trade}</Text>
                      <Text style={[calloutStyles.dist, { color: colors.textSecondary }]}>{`${worker.distanceKm} km`}</Text>
                    </View>
                  </View>
                  <View style={[calloutStyles.arrow, { borderTopColor: colors.surface }]} />
                </Callout>
              )}
            </Marker>
          );
        })}
      </MapView>

      {/* ── Overlay en colonne ── */}
      <View style={[styles.overlay, { paddingTop: insets.top }]} pointerEvents="box-none">

        {/* Barre du haut */}
        <View style={styles.topBar} pointerEvents="auto">
          <BackButton onPress={() => navigation.goBack()} />

          <Pressable
            style={[styles.searchPill, { backgroundColor: colors.surface }]}
            onPress={() => setLocationPickerVisible(true)}
          >
            <Ionicons name="search-outline" size={16} color={colors.textTertiary} />
            <Text style={[styles.searchText, { color: location ? colors.text : colors.textTertiary }]} numberOfLines={1}>
              {location || "Zone d'intervention"}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.iconBtn, { backgroundColor: colors.surface }]}
            onPress={() => Alert.alert("Filtres", "Filtres avancés bientôt disponibles.")}
          >
            <Ionicons name="options-outline" size={18} color={colors.text} />
          </Pressable>
        </View>

        {/* Chips catégories */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          pointerEvents="auto"
          style={styles.chipsScroll}
          keyboardShouldPersistTaps="handled"
        >
          {allCategories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                style={[
                  styles.chip,
                  active
                    ? { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark }
                    : { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? colors.white : colors.text }]}>
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Contrôles carte (droite) ── */}
      <View style={[styles.mapControls, { top: insets.top + 160 }]} pointerEvents="auto">
        <Pressable
          style={[styles.mapCtrlBtn, { backgroundColor: colors.surface }]}
          onPress={handleZoomIn}
        >
          <Ionicons name="add" size={20} color={colors.text} />
        </Pressable>
        <Pressable
          style={[styles.mapCtrlBtn, { backgroundColor: colors.surface }]}
          onPress={handleCenterOnUser}
        >
          <Ionicons name="locate-outline" size={18} color={colors.primary} />
        </Pressable>
      </View>

      {/* ── Bouton "Voir la liste" ── */}
      {!selectedWorker && (
        <View style={styles.listBtnWrap} pointerEvents="auto">
          <Pressable
            style={[styles.listBtn, { backgroundColor: colors.primaryDark }]}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="briefcase-outline" size={16} color={colors.white} />
            <Text style={[styles.listBtnText, { color: colors.white }]}>{"Voir la liste"}</Text>
          </Pressable>
        </View>
      )}

      {/* ── Bottom sheet worker sélectionné ── */}
      {selectedWorker && (
        <View
          style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.lg }]}
          pointerEvents="auto"
        >
          <View style={[styles.sheetHandle, { backgroundColor: colors.borderStrong }]} />

          <View style={styles.sheetTop}>
            <View>
              <Avatar name={selectedWorker.name} size={52} />
              <View style={[styles.onlineDot, { backgroundColor: colors.success, borderColor: colors.surface }]} />
            </View>
            <View style={styles.sheetIdentity}>
              <View style={styles.sheetNameRow}>
                <Text style={[styles.sheetName, { color: colors.text }]} numberOfLines={1}>
                  {selectedWorker.name}
                </Text>
                <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
              </View>
              <Text style={[styles.sheetTrade, { color: colors.textSecondary }]}>
                {selectedWorker.yearsExperience
                  ? `${selectedWorker.trade} · ${selectedWorker.yearsExperience} ans d'expérience`
                  : selectedWorker.trade}
              </Text>
            </View>
          </View>

          <View style={[styles.statsRow, { borderColor: colors.border }]}>
            <View style={styles.statItem}>
              <Ionicons name="star" size={13} color={colors.rating} />
              <Text style={[styles.statValue, { color: colors.text }]}>{selectedWorker.rating.toFixed(1)}</Text>
              <Text style={[styles.statMuted, { color: colors.textTertiary }]}>{` · ${selectedWorker.completedJobs}`}</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              <Ionicons name="time-outline" size={13} color={colors.textTertiary} />
              <Text style={[styles.statMuted, { color: colors.textSecondary }]}>{`~${selectedWorker.etaMinutes} min`}</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>{`${selectedWorker.distanceKm} km`}</Text>
            </View>
          </View>

          <View style={styles.sheetActions}>
            <Pressable
              style={[styles.actionIcon, { borderColor: colors.border }]}
              onPress={() => handleMessage(selectedWorker)}
            >
              <Ionicons name="chatbubble-outline" size={20} color={colors.text} />
            </Pressable>
            <Pressable
              style={[styles.actionIcon, { borderColor: colors.border }]}
              onPress={() => handleCall(selectedWorker)}
            >
              <Ionicons name="call-outline" size={20} color={colors.text} />
            </Pressable>
            <Pressable
              style={[styles.actionPrimary, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate("WorkerPublicProfile", { workerId: selectedWorker.id })}
            >
              <Text style={[styles.actionPrimaryText, { color: colors.white }]}>{"Voir la fiche"}</Text>
            </Pressable>
          </View>
        </View>
      )}

      <LocationPickerModal
        visible={locationPickerVisible}
        current={location}
        onConfirm={handleLocationConfirm}
        onClose={() => setLocationPickerVisible(false)}
      />
    </View>
  );
}

const calloutStyles = StyleSheet.create({
  bubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.xl,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
    minWidth: 130,
  },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  trade: { ...typography.captionStrong },
  dist: { ...typography.caption },
  arrow: {
    alignSelf: "center",
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },
});

const styles = StyleSheet.create({
  root: { flex: 1 },

  // Overlay colonne flex sur la carte
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  searchPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    height: 44,
    borderRadius: radii.pill,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  searchText: { flex: 1, ...typography.bodyMedium },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },

  chipsScroll: { marginTop: spacing.sm },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xs },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  chipText: { ...typography.bodyMedium },

  // Contrôles droite
  mapControls: {
    position: "absolute",
    right: spacing.lg,
    gap: spacing.sm,
  },
  mapCtrlBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },

  // Voir la liste
  listBtnWrap: {
    position: "absolute",
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  listBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  listBtnText: { ...typography.bodyMedium, fontWeight: "700" },

  // Bottom sheet
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
    gap: spacing.lg,
  },
  sheetHandle: { alignSelf: "center", width: 36, height: 4, borderRadius: radii.pill },
  sheetTop: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  onlineDot: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 11,
    height: 11,
    borderRadius: radii.pill,
    borderWidth: 2,
  },
  sheetIdentity: { flex: 1 },
  sheetNameRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  sheetName: { ...typography.h3, flex: 1 },
  sheetTrade: { ...typography.body, marginTop: 2 },

  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  statItem: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  statValue: { ...typography.bodyMedium, fontWeight: "700" },
  statMuted: { ...typography.body },
  statDivider: { width: 1, height: 20 },

  sheetActions: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: radii.lg,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  actionPrimary: {
    flex: 1,
    height: 48,
    borderRadius: radii.xl,
    alignItems: "center",
    justifyContent: "center",
  },
  actionPrimaryText: { ...typography.bodyMedium, fontWeight: "700" },
});
