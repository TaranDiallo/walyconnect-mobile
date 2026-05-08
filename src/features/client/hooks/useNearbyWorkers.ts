import * as Location from "expo-location";
import { useQuery } from "@tanstack/react-query";
import { fixedNearbyWorkers, type WorkerPreview } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { inferCategorySlug } from "@/features/worker/utils/inferCategory";

// Approximate GPS coords for each demo worker (Conakry quarters)
const DEMO_COORDS: Record<string, { lat: number; lng: number }> = {
  "worker-alpha": { lat: 9.5831, lng: -13.5835 }, // Nongo
  "worker-beta":  { lat: 9.5569, lng: -13.6079 }, // Kipé
  "worker-gamma": { lat: 9.5702, lng: -13.6224 }, // Ratoma
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

type RpcRow = {
  worker_id: string;
  full_name: string;
  headline: string | null;
  min_price: number | null;
  rating: number;
  completed_jobs: number;
  distance_m: number;
  verification_status: string;
  primary_category_id: string | null;
};

function toWorkerPreview(w: RpcRow): WorkerPreview {
  return {
    id: w.worker_id,
    name: w.full_name,
    trade: w.headline ?? "Prestataire",
    categoryId: w.primary_category_id ?? inferCategorySlug(w.headline) ?? undefined,
    rating: w.rating,
    completedJobs: w.completed_jobs,
    distanceKm: Math.round((w.distance_m / 1000) * 10) / 10,
    etaMinutes: Math.max(1, Math.round((w.distance_m / 1000) * 3)),
    priceHint: w.min_price
      ? `À partir de ${w.min_price.toLocaleString("fr-FR")} GNF`
      : "Devis sur place",
    available: true,
    verificationStatus: w.verification_status as WorkerPreview["verificationStatus"],
  };
}

export function useNearbyWorkers(categoryId?: string) {
  return useQuery<WorkerPreview[]>({
    queryKey: ["workers", "nearby", categoryId ?? "all"],
    queryFn: async () => {
      // Get GPS — needed both for demo distances and for the real RPC
      let loc: Location.LocationObject | null = null;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === "granted") {
          loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        }
      } catch {
        // GPS unavailable (simulator, permission revoked, etc.) — continue without it
      }

      if (!hasSupabaseConfig || !supabase) {
        // Demo mode: compute real haversine distances if GPS available
        return fixedNearbyWorkers
          .filter((w) => w.available)
          .map((w) => {
            if (!loc) return w;
            const coords = DEMO_COORDS[w.id];
            if (!coords) return w;
            return {
              ...w,
              distanceKm: haversineKm(
                loc.coords.latitude,
                loc.coords.longitude,
                coords.lat,
                coords.lng,
              ),
            };
          });
      }

      if (!loc) return fixedNearbyWorkers.filter((w) => w.available);

      const params: Record<string, unknown> = {
        _lat: loc.coords.latitude,
        _lng: loc.coords.longitude,
        _radius_km: 15,
      };
      if (categoryId) params._category_id = categoryId;

      const { data, error } = await supabase.rpc("find_available_workers", params);
      if (error) throw error;
      return ((data ?? []) as RpcRow[]).map(toWorkerPreview);
    },
    staleTime: 30_000,
  });
}
