import { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import * as Location from "expo-location";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export type LatLng = { latitude: number; longitude: number };

type RpcRow = {
  id: string;
  status: string;
  title: string;
  address: string;
  worker_id: string | null;
  worker_name: string | null;
  worker_headline: string | null;
  worker_phone: string | null;
  worker_avatar_url: string | null;
  worker_rating: number | null;
  worker_location: { type: "Point"; coordinates: [number, number] } | null;
};

export type MissionTrackingData = {
  id: string;
  status: string;
  title: string;
  address: string;
  worker: {
    id: string;
    name: string;
    headline: string;
    phone: string | null;
    avatarUrl: string | null;
    rating: number;
    location: LatLng | null;
  } | null;
  etaMinutes: number | null;
  clientLocation: LatLng | null;
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function useMissionTracking(requestId?: string) {
  const [clientLocation, setClientLocation] = useState<LatLng | null>(null);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setClientLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    })();
  }, []);

  const query = useQuery<RpcRow | null>({
    queryKey: ["mission-tracking", requestId ?? "none"],
    queryFn: async () => {
      if (!requestId || !hasSupabaseConfig || !supabase) return null;
      const { data, error } = await supabase.rpc("get_mission_tracking", {
        p_request_id: requestId,
      });
      if (error) throw error;
      return (data as RpcRow) ?? null;
    },
    refetchInterval: 15_000,
  });

  const data = useMemo((): MissionTrackingData | null => {
    const row = query.data;
    if (!row) return null;

    let workerLocation: LatLng | null = null;
    if (row.worker_location) {
      const [lng, lat] = row.worker_location.coordinates;
      workerLocation = { latitude: lat, longitude: lng };
    }

    let etaMinutes: number | null = null;
    if (clientLocation && workerLocation) {
      const distKm = haversineKm(
        workerLocation.latitude,
        workerLocation.longitude,
        clientLocation.latitude,
        clientLocation.longitude,
      );
      etaMinutes = Math.max(1, Math.round((distKm / 20) * 60));
    }

    return {
      id: row.id,
      status: row.status,
      title: row.title,
      address: row.address,
      worker: row.worker_id
        ? {
            id: row.worker_id,
            name: row.worker_name ?? "Prestataire",
            headline: row.worker_headline ?? "",
            phone: row.worker_phone ?? null,
            avatarUrl: row.worker_avatar_url ?? null,
            rating: row.worker_rating ?? 0,
            location: workerLocation,
          }
        : null,
      etaMinutes,
      clientLocation,
    };
  }, [query.data, clientLocation]);

  return { ...query, data };
}
