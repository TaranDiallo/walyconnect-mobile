import { useRef, useEffect, useState } from "react";
import { useWorkerLocationBroadcast } from "@/features/worker/hooks/useWorkerLocationBroadcast";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { Animated, ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import MapView, { Marker, Polyline } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton } from "@/shared/components/AppButton";
import { BackButton } from "@/shared/components/BackButton";
import { ArrivalMap } from "@/shared/components/ArrivalMap";
import { Avatar } from "@/shared/components/Avatar";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { fixedActiveMission, fixedNearbyWorkers, fixedServiceCategories, type WorkerPreview } from "@/data/fixtures";
import { useNearbyWorkers } from "@/features/client/hooks/useNearbyWorkers";
import { hasSupabaseConfig } from "@/core/supabase/client";
import { useMissionTracking } from "@/features/client/hooks/useMissionTracking";
import { useUpdateMissionStatus } from "@/features/client/hooks/useUpdateMissionStatus";
import { useCancelRequest } from "@/features/client/hooks/useServiceRequest";
import { useColors } from "@/shared/theme/ThemeContext";
import { colors as themeColors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";
import type { RootStackParamList } from "@/core/navigation/types";
import { RatingModal } from "@/shared/components/RatingModal";
import { useSubmitRating } from "@/features/client/hooks/useSubmitRating";

const steps = ["Demande confirmée", "Travailleur en route", "Validation"];
type MissionRoute = RouteProp<RootStackParamList, "MissionTracking">;
type Nav = NativeStackNavigationProp<RootStackParamList>;

const STATUS_STEP: Record<string, number> = {
  draft: 0, searching: 0, proposed: 0, accepted: 0,
  en_route: 1, arrived: 1, in_progress: 1,
  worker_done: 2, client_confirmed: 2, closed: 2,
  cancelled: -1, disputed: -1,
};

const MAP_STATUSES = new Set(["accepted", "en_route", "arrived", "in_progress", "worker_done"]);
const SEARCHING_STATUSES = new Set(["draft", "searching", "proposed"]);

const WORKER_TRANSITIONS: Partial<Record<string, { label: string; next: string }>> = {
  accepted:    { label: "Je suis en route",     next: "en_route"    },
  en_route:    { label: "Je suis arrivé",       next: "arrived"     },
  arrived:     { label: "Commencer le travail", next: "in_progress" },
  in_progress: { label: "Travail terminé",      next: "worker_done" },
};

// ── Tracking-state helpers ────────────────────────────────────────────────────

type LatLng = { latitude: number; longitude: number };

// Worker en haut à droite, client en bas à gauche — la route sort hors écran en bas
const DEMO_WORKER_LOC: LatLng = { latitude: 9.558, longitude: -13.645 };
const DEMO_CLIENT_LOC: LatLng = { latitude: 9.504, longitude: -13.698 };
// Région centrée sur le worker avec le client partiellement hors écran vers le bas
const DEMO_TRACKING_REGION = { latitude: 9.540, longitude: -13.660, latitudeDelta: 0.040, longitudeDelta: 0.040 };

function getTrackingRegion(worker: LatLng, client: LatLng) {
  // Biaisé vers le worker, le client peut sortir en bas de la carte
  const latCenter = worker.latitude - (worker.latitude - client.latitude) * 0.22;
  const lngCenter = (worker.longitude + client.longitude) / 2;
  const latDelta = Math.max(Math.abs(worker.latitude - client.latitude) * 2.0, 0.03);
  const lngDelta = Math.max(Math.abs(worker.longitude - client.longitude) * 2.0, 0.03);
  return { latitude: latCenter, longitude: lngCenter, latitudeDelta: latDelta, longitudeDelta: lngDelta };
}

function getTrackingStatusLabel(status: string, eta: number | null): string {
  if (status === "en_route") return eta ? `En route · ${eta} min` : "En route";
  if (status === "arrived" || status === "in_progress") return "Sur place";
  if (status === "worker_done") return "Travail terminé";
  return "Accepté";
}

function formatArrivalTime(etaMinutes: number): string {
  const t = new Date(Date.now() + etaMinutes * 60_000);
  return `${t.getHours()}h${String(t.getMinutes()).padStart(2, "0")}`;
}

// ── Searching-state helpers ────────────────────────────────────────────────────

const SEARCH_CENTER = { latitude: 9.537, longitude: -13.6773 };
const SEARCH_REGION = { ...SEARCH_CENTER, latitudeDelta: 0.045, longitudeDelta: 0.045 };
const RING_SIZE = 220;

function workerMarkerCoord(w: WorkerPreview, idx: number) {
  const angle = (idx * 137.5 * Math.PI) / 180;
  const deg = w.distanceKm / 111;
  return {
    latitude: SEARCH_CENTER.latitude + deg * Math.cos(angle),
    longitude: SEARCH_CENTER.longitude + deg * Math.sin(angle),
  };
}

function categoryIconName(categoryId?: string): keyof typeof Ionicons.glyphMap {
  const cat = fixedServiceCategories.find((c) => c.id === categoryId);
  return `${cat?.icon ?? "construct"}-outline` as keyof typeof Ionicons.glyphMap;
}

function formatElapsed(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function WorkerSearchPin({ worker }: { worker: WorkerPreview }) {
  return (
    <View style={pinS.wrap}>
      <View style={pinS.circle}>
        <Ionicons name={categoryIconName(worker.categoryId)} size={16} color={themeColors.primary} />
      </View>
    </View>
  );
}

const pinS = StyleSheet.create({
  wrap: { alignItems: "center" },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: themeColors.white,
    borderWidth: 2,
    borderColor: themeColors.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});

// ── Main helpers ───────────────────────────────────────────────────────────────

function getStepState(stepIndex: number, status: string): "done" | "active" | "pending" {
  const current = STATUS_STEP[status] ?? 0;
  if (current < 0) return "pending";
  if (stepIndex < current) return "done";
  if (stepIndex === current) return "active";
  return "pending";
}

function getEtaSubtitle(workerName: string, status: string): string {
  if (status === "arrived" || status === "in_progress") return `${workerName} est sur place`;
  if (status === "worker_done") return "Travail terminé";
  return `${workerName} est en route`;
}

export function MissionTrackingScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<MissionRoute>();
  const colors = useColors();
  const source = route.params?.source ?? "client";
  const requestId = route.params?.requestId;
  const { data: missionData, isLoading } = useMissionTracking(requestId);
  const updateStatus = useUpdateMissionStatus();
  const cancelRequest = useCancelRequest();
  const submitRating = useSubmitRating();
  const [ratingVisible, setRatingVisible] = useState(false);
  const insets = useSafeAreaInsets();
  const { data: nearbyWorkersData } = useNearbyWorkers();
  const [elapsed, setElapsed] = useState(0);
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const ring3 = useRef(new Animated.Value(0)).current;
  const dotAnim = useRef(new Animated.Value(1)).current;

  // Demo mode: pas de requestId OU Supabase non configuré
  const demo = !requestId || !hasSupabaseConfig;
  const status = missionData?.status ?? (demo ? fixedActiveMission.status : "searching");

  // GPS broadcast actif uniquement côté worker et quand la mission est en cours
  useWorkerLocationBroadcast(source === "worker" ? status : undefined);
  const title = missionData?.title ?? (demo ? fixedActiveMission.title : "");
  const address = missionData?.address ?? (demo ? fixedActiveMission.address : "");
  const worker = missionData?.worker ?? (demo
    ? { id: "demo", name: fixedActiveMission.workerName, headline: fixedActiveMission.workerTrade, phone: null, avatarUrl: null, rating: 4.9, location: null }
    : null);
  const etaMinutes = missionData?.etaMinutes ?? (demo ? fixedActiveMission.etaMinutes : null);
  const clientLocation = missionData?.clientLocation ?? null;
  const workerLocation = worker?.location ?? null;

  const showMap = MAP_STATUSES.has(status);
  const isSearching = SEARCHING_STATUSES.has(status);
  const canValidate = status === "worker_done";
  const canGoBack = navigation.canGoBack();

  const workerTransition = WORKER_TRANSITIONS[status];

  // ── Timer ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isSearching) return;
    setElapsed(0);
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isSearching]);

  // ── Sonar + dot animation ─────────────────────────────────────────────────
  useEffect(() => {
    if (!isSearching) return;
    const makeRing = (anim: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, { toValue: 1, duration: 2400, useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      );
    const a1 = makeRing(ring1, 0);
    const a2 = makeRing(ring2, 800);
    const a3 = makeRing(ring3, 1600);
    const dot = Animated.loop(
      Animated.sequence([
        Animated.timing(dotAnim, { toValue: 1.6, duration: 700, useNativeDriver: true }),
        Animated.timing(dotAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    a1.start(); a2.start(); a3.start(); dot.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); dot.stop(); };
  }, [isSearching, ring1, ring2, ring3, dotAnim]);

  // ── Searching layout ──────────────────────────────────────────────────────
  const searchWorkers = (nearbyWorkersData ?? []).filter((w) => w.distanceKm <= 2);
  const addressShort = address.split(",")[0].trim();

  if (isSearching) {
    const workerCount = searchWorkers.length;
    const demoCategory = demo ? fixedActiveMission.category : "";
    return (
      <View style={sS.root}>
        {/* Carte plein écran */}
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={SEARCH_REGION}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass={false}
          scrollEnabled={false}
          zoomEnabled={false}
          pitchEnabled={false}
          rotateEnabled={false}
        >
          {searchWorkers.map((worker, i) => (
            <Marker
              key={worker.id}
              coordinate={workerMarkerCoord(worker, i)}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
            >
              <WorkerSearchPin worker={worker} />
            </Marker>
          ))}
        </MapView>

        {/* Anneaux sonar + pin centre */}
        <View style={sS.sonarOverlay} pointerEvents="none">
          <View style={sS.sonarContainer}>
            {[ring1, ring2, ring3].map((anim, i) => (
              <Animated.View
                key={i}
                style={[
                  sS.sonarRing,
                  {
                    opacity: anim.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.35, 0] }),
                    transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.4] }) }],
                  },
                ]}
              />
            ))}
            <View style={sS.centerPin}>
              <Ionicons name="location" size={22} color="#fff" />
            </View>
          </View>
        </View>

        {/* Carte de statut flottante */}
        <View style={[sS.topCard, { top: insets.top + spacing.sm, backgroundColor: colors.surface }]}>
          <Animated.View style={[sS.pulsingDot, { transform: [{ scale: dotAnim }], backgroundColor: status === "proposed" ? colors.warning : colors.primary }]} />
          <View style={sS.topCardText}>
            <Text style={[sS.topCardTitle, { color: colors.text }]} numberOfLines={1}>
              {status === "proposed" ? "Professionnel notifié…" : "Recherche de pros…"}
            </Text>
            <Text style={[sS.topCardSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {status === "proposed"
                ? "En attente de confirmation du prestataire"
                : `${workerCount} professionnel${workerCount !== 1 ? "s" : ""} disponible${workerCount !== 1 ? "s" : ""} à proximité`}
            </Text>
          </View>
          <Text style={[sS.timerText, { color: status === "proposed" ? colors.warning : colors.primary }]}>{formatElapsed(elapsed)}</Text>
        </View>

        {/* Bottom sheet */}
        <View style={[sS.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={[sS.handle, { backgroundColor: colors.borderStrong }]} />
          <Pressable
            onPress={() => requestId
              ? navigation.navigate("MissionDetail", { missionId: requestId, title, address, status })
              : undefined
            }
            style={({ pressed }) => pressed && sS.pressed}
          >
            <Text style={[sS.sheetLabel, { color: colors.textTertiary }]}>{"VOTRE DEMANDE  ›"}</Text>
            <Text style={[sS.sheetTitle, { color: colors.text }]} numberOfLines={2}>
              {demoCategory ? `${title} · ${demoCategory}` : title}
            </Text>
            {addressShort ? (
              <View style={sS.sheetMeta}>
                <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                <Text style={[sS.metaText, { color: colors.textSecondary }]}>{addressShort}</Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable
            style={({ pressed }) => [sS.cancelBtn, { borderColor: colors.border }, pressed && sS.pressed]}
            onPress={() => {
              if (requestId) {
                cancelRequest.mutate(requestId, { onSuccess: () => navigation.goBack() });
              } else {
                navigation.goBack();
              }
            }}
          >
            <Ionicons name="close" size={16} color={colors.danger} />
            <Text style={[sS.cancelText, { color: colors.danger }]}>{"Annuler la demande"}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Tracking layout (worker en route / sur place / en cours) ─────────────
  if (showMap) {
    const workerLoc = workerLocation ?? DEMO_WORKER_LOC;
    const clientLoc = clientLocation ?? DEMO_CLIENT_LOC;
    const arrivalTime = etaMinutes ? formatArrivalTime(etaMinutes) : null;
    const statusLabel = getTrackingStatusLabel(status, etaMinutes);
    const demoJobs = demo ? (fixedNearbyWorkers.find((w) => w.name === worker?.name)?.completedJobs ?? 132) : 0;
    const mapRegion = demo ? DEMO_TRACKING_REGION : getTrackingRegion(workerLoc, clientLoc);

    return (
      <View style={tS.root}>
        {/* Carte plein écran */}
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={mapRegion}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass={false}
          showsScale={false}
          toolbarEnabled={false}
        >
          {/* Pin worker (point bleu) */}
          <Marker coordinate={workerLoc} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={tS.workerDot} />
          </Marker>
          {/* Route */}
          <Polyline
            coordinates={[workerLoc, clientLoc]}
            strokeColor={themeColors.primary}
            strokeWidth={5}
          />
        </MapView>

        {/* Overlay haut */}
        <View style={[tS.topOverlay, { paddingTop: insets.top + spacing.sm }]}>
          {canGoBack && <BackButton onPress={() => navigation.goBack()} />}
          <View style={[tS.statusPill, { backgroundColor: colors.surface }]}>
            <View style={[tS.statusDot, { backgroundColor: colors.primary }]} />
            <Text style={[tS.statusPillText, { color: colors.text }]}>{statusLabel}</Text>
          </View>
        </View>

        {/* Bottom sheet */}
        <View style={[tS.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.md }]}>
          <View style={[tS.handle, { backgroundColor: colors.borderStrong }]} />

          {/* Worker */}
          {worker && (
            <View style={tS.workerRow}>
              <Avatar name={worker.name} size={52} />
              <View style={tS.workerInfo}>
                <View style={tS.workerNameRow}>
                  <Text style={[tS.workerName, { color: colors.text }]}>{worker.name}</Text>
                  <View style={[tS.verifiedBadge, { backgroundColor: colors.primarySubtle }]}>
                    <Ionicons name="checkmark" size={10} color={colors.primary} />
                    <Text style={[tS.verifiedText, { color: colors.primary }]}>{"VÉRIFIÉ"}</Text>
                  </View>
                </View>
                <View style={tS.workerStats}>
                  <Ionicons name="star" size={13} color={colors.rating} />
                  <Text style={[tS.workerMeta, { color: colors.textSecondary }]}>
                    {`${worker.rating.toFixed(1)}  ·  ${demoJobs} missions  ·  ${worker.headline}`}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* ETA */}
          {etaMinutes != null && arrivalTime && (
            <View style={[tS.etaCard, { backgroundColor: colors.surfaceAlt }]}>
              <View style={tS.etaLeft}>
                <Text style={[tS.etaLabel, { color: colors.textTertiary }]}>{"ARRIVÉE ESTIMÉE"}</Text>
                <View style={tS.etaTimeRow}>
                  <Text style={[tS.etaHour, { color: colors.text }]}>{arrivalTime}</Text>
                  <Text style={[tS.etaCountdown, { color: colors.primary }]}>{` · ${etaMinutes} min`}</Text>
                </View>
              </View>
              <View style={tS.etaActions}>
                <Pressable
                  style={[tS.etaIconBtn, { borderColor: colors.border }]}
                  onPress={() => Alert.alert("ETA", "Actualisation de l'heure d'arrivée…")}
                >
                  <Ionicons name="reload" size={18} color={colors.text} />
                </Pressable>
                <Pressable
                  style={[tS.etaIconBtnFilled, { backgroundColor: colors.primary }]}
                  onPress={() => worker?.phone
                    ? Linking.openURL(`tel:${worker.phone}`)
                    : Alert.alert("Appel", "Le numéro est disponible une fois la mission acceptée.")
                  }
                >
                  <Ionicons name="call" size={18} color="#fff" />
                </Pressable>
              </View>
            </View>
          )}

          {/* Résumé mission — cliquable → MissionDetail */}
          <Pressable
            style={({ pressed }) => [tS.missionCard, { borderColor: colors.border }, pressed && { opacity: 0.85 }]}
            onPress={() => requestId
              ? navigation.navigate("MissionDetail", { missionId: requestId, title, address, status, workerName: worker?.name })
              : undefined
            }
          >
            <View style={tS.missionInfo}>
              <Text style={[tS.missionTitle, { color: colors.text }]} numberOfLines={1}>{title}</Text>
              <Text style={[tS.missionMeta, { color: colors.textSecondary }]}>
                {[demo ? fixedActiveMission.category : null, addressShort].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>

          {/* Worker — avancer le statut de la mission */}
          {source === "worker" && workerTransition && (
            <AppButton
              label={workerTransition.label}
              loading={updateStatus.isPending}
              onPress={() =>
                requestId && updateStatus.mutate(
                  { requestId, status: workerTransition.next },
                  { onError: () => Alert.alert("Erreur", "Impossible de mettre à jour le statut. Réessayez.") },
                )
              }
            />
          )}

          {source === "worker" && status === "worker_done" && (
            <AppButton label="En attente de validation client" variant="outline" disabled />
          )}

          {/* Valider si worker_done — côté client uniquement */}
          {source !== "worker" && canValidate && (
            <AppButton
              label="Valider le travail"
              loading={updateStatus.isPending}
              onPress={() => {
                if (!requestId) return;
                updateStatus.mutate(
                  { requestId, status: "client_confirmed" },
                  { onSuccess: () => setRatingVisible(true) },
                );
              }}
            />
          )}

          {/* Annuler la mission — client uniquement quand pas encore terminé */}
          {source !== "worker" && requestId && !canValidate && (
            <Pressable
              style={({ pressed }) => [tS.dangerLink, pressed && { opacity: 0.7 }]}
              onPress={() =>
                Alert.alert(
                  "Annuler la mission ?",
                  "Le prestataire sera notifié. Cette action est irréversible.",
                  [
                    { text: "Non, continuer", style: "cancel" },
                    {
                      text: "Oui, annuler",
                      style: "destructive",
                      onPress: () =>
                        cancelRequest.mutate(requestId, {
                          onSuccess: () => navigation.navigate("ClientMissions" as never),
                          onError: () => Alert.alert("Erreur", "Impossible d'annuler. Réessayez."),
                        }),
                    },
                  ]
                )
              }
            >
              <Text style={[tS.dangerLinkText, { color: colors.danger }]}>{"Annuler la mission"}</Text>
            </Pressable>
          )}

          {/* Abandonner — worker uniquement, hors worker_done */}
          {source === "worker" && requestId && status !== "worker_done" && (
            <Pressable
              style={({ pressed }) => [tS.dangerLink, pressed && { opacity: 0.7 }]}
              onPress={() =>
                Alert.alert(
                  "Abandonner la mission ?",
                  "Le client sera notifié. Votre gain pour cette mission sera annulé.",
                  [
                    { text: "Non, continuer", style: "cancel" },
                    {
                      text: "Oui, abandonner",
                      style: "destructive",
                      onPress: () =>
                        cancelRequest.mutate(requestId, {
                          onSuccess: () => navigation.navigate("AppTabs" as never),
                          onError: () => Alert.alert("Erreur", "Impossible d'abandonner. Réessayez."),
                        }),
                    },
                  ]
                )
              }
            >
              <Text style={[tS.dangerLinkText, { color: colors.danger }]}>{"Abandonner la mission"}</Text>
            </Pressable>
          )}

          {/* Signaler un problème — les deux parties, sauf si déjà disputed */}
          {requestId && status !== "disputed" && (
            <Pressable
              style={({ pressed }) => [tS.dangerLink, pressed && { opacity: 0.7 }]}
              onPress={() =>
                Alert.alert(
                  "Signaler un problème ?",
                  "La mission passera en litige. Le support WalyConnect va intervenir.",
                  [
                    { text: "Annuler", style: "cancel" },
                    {
                      text: "Signaler",
                      style: "destructive",
                      onPress: () =>
                        updateStatus.mutate(
                          { requestId, status: "disputed" },
                          { onSuccess: () => navigation.navigate("ClientMissions" as never) },
                        ),
                    },
                  ]
                )
              }
            >
              <Text style={[tS.dangerLinkText, { color: colors.textSecondary }]}>{"Signaler un problème"}</Text>
            </Pressable>
          )}

          <RatingModal
            visible={ratingVisible}
            workerName={worker?.name ?? "le prestataire"}
            loading={submitRating.isPending}
            onSubmit={(rating) => {
              if (!requestId) {
                navigation.navigate("ClientMissions" as never);
                return;
              }
              submitRating.mutate(
                { requestId, rating },
                {
                  onSuccess: () => {
                    setRatingVisible(false);
                    navigation.navigate("ClientMissions" as never);
                  },
                },
              );
            }}
            onSkip={() => {
              setRatingVisible(false);
              if (requestId) {
                updateStatus.mutate(
                  { requestId, status: "closed" },
                  { onSuccess: () => navigation.navigate("ClientMissions" as never) },
                );
              } else {
                navigation.navigate("ClientMissions" as never);
              }
            }}
          />
        </View>
      </View>
    );
  }

  const fallbackTitle =
    status === "cancelled" ? "Mission annulée" :
    status === "disputed"  ? "Mission en litige" :
    status === "closed" || status === "client_confirmed" ? "Mission terminée" :
    "Mission en cours";

  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader
        title={fallbackTitle}
        subtitle={address}
        onBack={canGoBack ? () => navigation.goBack() : undefined}
      />

      {status === "disputed" && (
        <View style={[styles.disputeBanner, { backgroundColor: colors.surface, borderColor: colors.danger }]}>
          <Ionicons name="warning-outline" size={18} color={colors.danger} />
          <View style={styles.disputeCopy}>
            <Text style={[styles.disputeTitle, { color: colors.danger }]}>{"Mission en litige"}</Text>
            <Text style={[styles.disputeSub, { color: colors.textSecondary }]}>
              {"Le support WalyConnect va vous contacter. Conservez les preuves (photos, messages)."}
            </Text>
          </View>
        </View>
      )}

      {isLoading && !missionData && !demo && (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {worker && (
        <Card style={styles.workerCard}>
          <View style={styles.workerRow}>
            <Avatar name={worker.name} size={46} />
            <View style={styles.workerCopy}>
              <Text style={[styles.workerName, { color: colors.text }]}>{worker.name}</Text>
              <Text style={[styles.workerMeta, { color: colors.textSecondary }]}>{worker.headline}</Text>
            </View>
            {worker.rating > 0 && (
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={13} color={colors.rating} />
                <Text style={[styles.rating, { color: colors.text }]}>{worker.rating.toFixed(1)}</Text>
              </View>
            )}
          </View>
          <View style={styles.actions}>
            <AppButton
              label="Message"
              variant="outline"
              style={styles.actionButton}
              onPress={() => navigation.navigate("MissionChat", { source, requestId })}
            />
            <AppButton
              label="Appeler"
              style={styles.actionButton}
              onPress={() => worker.phone && Linking.openURL(`tel:${worker.phone}`)}
            />
          </View>
        </Card>
      )}

      <Card style={styles.progressCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Suivi</Text>
        {steps.map((step, index) => {
          const state = getStepState(index, status);
          const isLast = index === steps.length - 1;
          return (
            <View key={step} style={styles.stepItem}>
              <View style={styles.stepIndicator}>
                <View style={[
                  styles.stepDot,
                  { borderColor: colors.borderStrong, backgroundColor: colors.surface },
                  state === "done" && { backgroundColor: colors.primary, borderColor: colors.primary },
                  state === "active" && { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
                ]} />
                {!isLast && (
                  <View style={[
                    styles.stepConnector,
                    { backgroundColor: colors.border },
                    state === "done" && { backgroundColor: colors.primary },
                  ]} />
                )}
              </View>
              <Text style={[
                styles.stepLabel,
                { color: colors.textTertiary },
                state === "done" && { color: colors.textSecondary },
                state === "active" && { color: colors.text },
              ]}>
                {step}
              </Text>
            </View>
          );
        })}
      </Card>

      <RatingModal
        visible={ratingVisible}
        workerName={worker?.name ?? "le prestataire"}
        loading={submitRating.isPending}
        onSubmit={(rating) => {
          if (!requestId) { navigation.navigate("ClientMissions" as never); return; }
          submitRating.mutate(
            { requestId, rating },
            { onSuccess: () => { setRatingVisible(false); navigation.navigate("ClientMissions" as never); } },
          );
        }}
        onSkip={() => {
          setRatingVisible(false);
          if (requestId) {
            updateStatus.mutate(
              { requestId, status: "closed" },
              { onSuccess: () => navigation.navigate("ClientMissions" as never) },
            );
          } else {
            navigation.navigate("ClientMissions" as never);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  loadingRow: { alignItems: "center", paddingVertical: spacing.lg },
  searchingCard: { marginBottom: spacing.md },
  searchingRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  searchingCopy: { flex: 1 },
  searchingTitle: { ...typography.bodyMedium },
  searchingSub: { ...typography.caption, marginTop: spacing.xs },
  etaCard: { marginTop: spacing.md, marginBottom: spacing.md },
  etaRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  etaCopy: { flex: 1 },
  etaLabel: { ...typography.label },
  etaSub: { ...typography.caption, marginTop: spacing.xs },
  etaValue: { ...typography.title },
  workerCard: { marginBottom: spacing.md },
  workerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  workerCopy: { flex: 1 },
  workerName: { ...typography.bodyMedium },
  workerMeta: { ...typography.caption, marginTop: spacing.xs },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  rating: { ...typography.captionStrong },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  actionButton: { flex: 1 },
  progressCard: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.h2, marginBottom: spacing.md },
  stepItem: { flexDirection: "row", gap: spacing.md, alignItems: "stretch" },
  stepIndicator: { alignItems: "center", width: 12 },
  stepDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  stepConnector: {
    width: 2,
    minHeight: spacing.xl,
    flex: 1,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  stepLabel: {
    ...typography.label,
    flex: 1,
    paddingBottom: spacing.lg,
  },
  validateButton: { marginTop: spacing.xs },
  disputeBanner: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: spacing.lg,
    marginHorizontal: spacing.lg,
  },
  disputeCopy: { flex: 1 },
  disputeTitle: { ...typography.bodyMedium, marginBottom: 2 },
  disputeSub: { ...typography.caption },
});

// ── Searching layout styles ────────────────────────────────────────────────────
const sS = StyleSheet.create({
  root: { flex: 1 },

  sonarOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  sonarContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  sonarRing: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: RING_SIZE / 2,
    backgroundColor: "rgba(52, 168, 83, 0.3)",
  },
  centerPin: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: themeColors.primary,
    borderWidth: 3,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },

  topCard: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    borderRadius: radii.xl,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  pulsingDot: { width: 12, height: 12, borderRadius: 6 },
  topCardText: { flex: 1 },
  topCardTitle: { ...typography.bodyMedium },
  topCardSub: { ...typography.caption, marginTop: 1 },
  timerText: { ...typography.bodyMedium, fontWeight: "700" },

  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  handle: { alignSelf: "center", width: 36, height: 4, borderRadius: 2 },
  sheetLabel: { ...typography.overline },
  sheetTitle: { ...typography.h2 },
  sheetMeta: { flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap" },
  metaText: { ...typography.body },
  metaDot: { width: 3, height: 3, borderRadius: 2 },
  metaBold: { ...typography.bodyMedium, fontWeight: "700" },
  cancelBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    height: 52,
    borderRadius: radii.xl,
    borderWidth: 1,
  },
  cancelText: { ...typography.bodyMedium },
  pressed: { opacity: 0.8 },
});

// ── Tracking layout styles ─────────────────────────────────────────────────────
const tS = StyleSheet.create({
  root: { flex: 1 },

  topOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusPillText: { ...typography.bodyMedium, fontWeight: "600" },

  workerDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: themeColors.primary,
    borderWidth: 3,
    borderColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },

  sheet: {
    position: "absolute",
    bottom: 0, left: 0, right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.lg,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  handle: { alignSelf: "center", width: 36, height: 4, borderRadius: 2 },

  workerRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  workerInfo: { flex: 1 },
  workerNameRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  workerName: { ...typography.h3 },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  verifiedText: { ...typography.overline, fontWeight: "700", fontSize: 10 },
  workerStats: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  workerMeta: { ...typography.caption },

  etaCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  etaLeft: { flex: 1 },
  etaLabel: { ...typography.overline, marginBottom: 2 },
  etaTimeRow: { flexDirection: "row", alignItems: "baseline", gap: 0 },
  etaHour: { fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  etaCountdown: { fontSize: 28, fontWeight: "700" },
  etaActions: { flexDirection: "row", gap: spacing.sm },
  etaIconBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  etaIconBtnFilled: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },

  missionCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  missionInfo: { flex: 1 },
  missionTitle: { ...typography.bodyMedium, fontWeight: "700" },
  missionMeta: { ...typography.caption, marginTop: 2 },
  missionBudget: { ...typography.h3, fontWeight: "700" },
  dangerLink: {
    alignItems: "center",
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  dangerLinkText: {
    ...typography.caption,
    textDecorationLine: "underline",
  },
});
