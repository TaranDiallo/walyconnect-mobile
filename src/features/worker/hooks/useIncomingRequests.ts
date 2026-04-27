import { useQuery } from "@tanstack/react-query";
import { fixedIncomingRequests, type RequestPreview } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useIncomingRequests() {
  const { user } = useAuth();

  return useQuery<RequestPreview[]>({
    queryKey: ["requests", "incoming", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return fixedIncomingRequests;
      const { data, error } = await supabase
        .from("request_assignments")
        .select("*, service_requests(*, service_categories(name, icon, slug))")
        .eq("worker_id", user.id)
        .eq("status", "proposed");
      if (error) throw error;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (data ?? []).map((a: any) => ({
        id: a.service_requests.id,
        categorySlug: a.service_requests.service_categories?.slug ?? "",
        category: a.service_requests.service_categories?.name ?? "",
        title: a.service_requests.title,
        address: a.service_requests.address,
        distanceKm: 0,
        budget: a.service_requests.estimated_price
          ? `${a.service_requests.estimated_price} GNF`
          : "Devis",
        urgency: "Maintenant" as const,
      }));
    },
    staleTime: 15_000,
  });
}
