import { useMutation, useQuery } from "@tanstack/react-query";
import { fixedActiveMission } from "@/data/fixtures";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import type { UrgencyLevel } from "@/shared/types/database";

type CreateRequestInput = {
  categoryId: string;
  title: string;
  description: string;
  address: string;
  urgency: UrgencyLevel;
};

export function useActiveServiceRequest(requestId?: string) {
  return useQuery({
    queryKey: ["serviceRequest", requestId ?? "active"],
    queryFn: async () => {
      if (!requestId || !hasSupabaseConfig || !supabase) return fixedActiveMission;
      const { data, error } = await supabase
        .from("service_requests")
        .select("*")
        .eq("id", requestId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: true,
  });
}

export function useCreateServiceRequest() {
  return useMutation({
    mutationFn: async (input: CreateRequestInput) => {
      if (!hasSupabaseConfig || !supabase) {
        return { id: `mock-${Date.now()}`, ...input };
      }
      const { data, error } = await supabase
        .from("service_requests")
        .insert({
          category_id: input.categoryId,
          title: input.title,
          description: input.description,
          address: input.address,
          urgency: input.urgency,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceRequest"] });
    },
  });
}
