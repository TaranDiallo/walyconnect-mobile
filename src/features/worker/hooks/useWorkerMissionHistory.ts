import { useQuery } from "@tanstack/react-query";
import { fixedMissionHistory } from "@/data/fixtures";
import type { MissionSummary } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

type AssignmentRow = {
  id: string;
  status: string;
  responded_at: string | null;
  service_requests: {
    id: string;
    title: string;
    address: string;
    status: string;
    service_categories: { name: string; icon: string } | null;
  } | null;
};

export function useWorkerMissionHistory() {
  const { user } = useAuth();

  return useQuery<MissionSummary[]>({
    queryKey: ["workerMissionHistory", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return fixedMissionHistory;
      const { data, error } = await supabase
        .from("request_assignments")
        .select(`
          id, status, responded_at,
          service_requests (
            id, title, address, status,
            service_categories ( name, icon )
          )
        `)
        .eq("worker_id", user.id)
        .neq("status", "proposed")
        .order("responded_at", { ascending: false })
        .limit(30);
      if (error) throw error;

      return ((data ?? []) as unknown as AssignmentRow[]).map((row) => {
        const req = row.service_requests;
        const cat = req?.service_categories;
        // For declined/expired assignments, use the assignment status as display status.
        // For accepted ones, use the request's current status (lifecycle progress).
        const displayStatus =
          row.status === "accepted" ? (req?.status ?? "accepted") : row.status;
        return {
          id: req?.id ?? row.id,
          title: req?.title ?? "Mission",
          category: cat?.name ?? "",
          categoryIcon: cat?.icon ? `${cat.icon}-outline` : "briefcase-outline",
          address: req?.address ?? "",
          date: row.responded_at
            ? new Date(row.responded_at).toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "short",
              })
            : "—",
          status: displayStatus,
        };
      });
    },
    staleTime: 30_000,
  });
}
