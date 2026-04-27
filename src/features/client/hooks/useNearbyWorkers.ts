import { useQuery } from "@tanstack/react-query";
import { fixedNearbyWorkers, type WorkerPreview } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useNearbyWorkers(categorySlug?: string) {
  return useQuery<WorkerPreview[]>({
    queryKey: ["workers", "nearby", categorySlug ?? "all"],
    queryFn: async () => {
      if (!hasSupabaseConfig || !supabase) {
        return fixedNearbyWorkers.filter((w) =>
          w.available && (!categorySlug || w.trade.toLowerCase().includes(categorySlug))
        );
      }
      // TODO: call supabase.rpc("find_available_workers", { _category_id, _lat, _lng })
      // Requires expo-location for real coordinates
      return fixedNearbyWorkers.filter((w) => w.available);
    },
    staleTime: 30_000,
  });
}
