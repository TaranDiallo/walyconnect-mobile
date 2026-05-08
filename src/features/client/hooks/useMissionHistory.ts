import { useQuery } from "@tanstack/react-query";
import { fixedMissionHistory, type MissionSummary } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useMissionHistory() {
  const { user } = useAuth();

  return useQuery<MissionSummary[]>({
    queryKey: ["missionHistory", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return fixedMissionHistory;

      const { data, error } = await supabase
        .from("service_requests")
        .select("id, title, address, status, created_at, category:service_categories(name, icon)")
        .eq("client_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;

      return (data ?? []).map((r: Record<string, unknown>) => {
        const cat = r.category as Record<string, string> | null;
        return {
          id: r.id as string,
          title: r.title as string,
          category: cat?.name ?? "Service",
          categoryIcon: (cat?.icon ?? "briefcase-outline") + "-outline",
          address: r.address as string,
          date: new Date(r.created_at as string).toLocaleDateString("fr-FR"),
          status: r.status as string,
        } satisfies MissionSummary;
      });
    },
    staleTime: 30_000,
  });
}
