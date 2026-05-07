import { useEffect } from "react";
import * as Location from "expo-location";
import { useAuth } from "@/core/auth/AuthProvider";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

// Synchronise la position GPS du worker vers worker_profiles.last_location.
// N'est actif que si le worker est disponible (is_available = true).
export function useWorkerLocationSync(isAvailable: boolean) {
  const { user } = useAuth();

  useEffect(() => {
    if (!isAvailable || !user || !hasSupabaseConfig || !supabase) return;

    let subscription: Location.LocationSubscription | null = null;

    void (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 30_000,
          distanceInterval: 50,
        },
        async (loc) => {
          const { error } = await supabase!.rpc("update_worker_location", {
            _lat: loc.coords.latitude,
            _lng: loc.coords.longitude,
          });
          if (error) console.warn("[useWorkerLocationSync] RPC error:", error.message);
        }
      );
    })();

    return () => {
      subscription?.remove();
    };
  }, [isAvailable, user]);
}
