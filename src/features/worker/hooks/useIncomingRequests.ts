import { useQuery } from "@tanstack/react-query";
import { fixedIncomingRequests, type RequestPreview } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

type IncomingRpcRow = {
  assignment_id: string;
  request_id: string;
  category_name: string | null;
  category_slug: string | null;
  title: string;
  address: string;
  urgency: string;
  estimated_price: number | null;
  distance_m: number | null;
  is_direct: boolean;
};

const URGENCY_LABEL: Record<string, RequestPreview["urgency"]> = {
  now: "Maintenant",
  today: "Aujourd'hui",
  scheduled: "Planifié",
};

export function useIncomingRequests() {
  const { user } = useAuth();

  return useQuery<RequestPreview[]>({
    queryKey: ["requests", "incoming", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return fixedIncomingRequests;
      const { data, error } = await supabase.rpc("get_worker_incoming_requests", {
        p_worker_id: user.id,
      });
      if (error) throw error;
      return ((data as IncomingRpcRow[]) ?? []).map((row) => ({
        id: row.request_id,
        assignmentId: row.assignment_id,
        categorySlug: row.category_slug ?? "",
        category: row.category_name ?? "",
        title: row.title,
        address: row.address,
        distanceKm:
          row.distance_m != null ? Math.round(row.distance_m / 100) / 10 : 0,
        budget:
          row.estimated_price != null
            ? `${row.estimated_price.toLocaleString("fr-FR")} GNF`
            : "Devis",
        urgency: URGENCY_LABEL[row.urgency] ?? "Maintenant",
        isDirect: row.is_direct ?? false,
      }));
    },
    staleTime: 15_000,
  });
}
