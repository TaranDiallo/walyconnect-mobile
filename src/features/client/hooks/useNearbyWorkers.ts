import * as Location from "expo-location";
import { useQuery } from "@tanstack/react-query";
import { fixedNearbyWorkers, type WorkerPreview } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { inferCategorySlug } from "@/features/worker/utils/inferCategory";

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
      if (!hasSupabaseConfig || !supabase) {
        return fixedNearbyWorkers.filter((w) => w.available);
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        return fixedNearbyWorkers.filter((w) => w.available);
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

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
