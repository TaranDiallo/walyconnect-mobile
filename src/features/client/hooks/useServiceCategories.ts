import { useQuery } from "@tanstack/react-query";
import { fixedServiceCategories } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import type { ServiceCategory } from "@/shared/types/database";

export type { ServiceCategory };

export function useServiceCategories() {
  return useQuery<ServiceCategory[]>({
    queryKey: ["serviceCategories"],
    queryFn: async () => {
      if (!hasSupabaseConfig || !supabase) return fixedServiceCategories as ServiceCategory[];
      const { data, error } = await supabase
        .from("service_categories")
        .select("id, slug, name, description, icon, active, created_at")
        .eq("active", true)
        .order("name");
      if (error) throw error;
      return (data ?? fixedServiceCategories) as ServiceCategory[];
    },
    staleTime: Infinity,
  });
}
