import { useQuery } from "@tanstack/react-query";
import { fixedActiveMission } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useMissionTracking(requestId?: string) {
  return useQuery({
    queryKey: ["mission", requestId ?? "active"],
    queryFn: async () => {
      if (!requestId || !hasSupabaseConfig || !supabase) return fixedActiveMission;
      const { data, error } = await supabase
        .from("service_requests")
        .select("*, profiles!assigned_worker_id(full_name, avatar_url)")
        .eq("id", requestId)
        .single();
      if (error) throw error;
      return data;
    },
    refetchInterval: 10_000,
  });
}
