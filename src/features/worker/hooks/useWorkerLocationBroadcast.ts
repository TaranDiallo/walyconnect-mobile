// src/features/worker/hooks/useWorkerLocationBroadcast.ts
import { useEffect, useRef } from "react";
import * as Location from "expo-location";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

const ACTIVE_STATUSES = new Set(["accepted", "en_route", "arrived", "in_progress"]);

export function useWorkerLocationBroadcast(missionStatus: string | undefined) {
  const { user } = useAuth();
  const userId = user?.id;
  const subRef = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    const isActive = !!missionStatus && ACTIVE_STATUSES.has(missionStatus);

    if (!isActive || !userId || !hasSupabaseConfig || !supabase) {
      subRef.current?.remove();
      subRef.current = null;
      return;
    }

    const sb = supabase;
    const uid = userId;

    void (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      subRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 30_000,
          distanceInterval: 20,
        },
        async (loc) => {
          const { latitude, longitude } = loc.coords;
          await sb
            .from("worker_profiles")
            .update({
              last_location: `SRID=4326;POINT(${longitude} ${latitude})`,
              last_location_at: new Date().toISOString(),
            })
            .eq("user_id", uid);
        },
      );
    })();

    return () => {
      subRef.current?.remove();
      subRef.current = null;
    };
  }, [missionStatus, userId]);
}
