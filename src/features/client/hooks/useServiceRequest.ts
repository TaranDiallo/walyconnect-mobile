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
  scheduledFor?: string;
  preferredWorkerId?: string;
  clientBudget?: number;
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
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Non authentifié. Veuillez vous reconnecter.");
      const { data, error } = await supabase
        .from("service_requests")
        .insert({
          client_id: user.id,
          category_id: input.categoryId,
          title: input.title,
          description: input.description,
          address: input.address,
          urgency: input.urgency,
          status: "searching",
          scheduled_for: input.scheduledFor ?? null,
          assigned_worker_id: input.preferredWorkerId ?? null,
          estimated_price: input.clientBudget ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceRequest"] });
      queryClient.invalidateQueries({ queryKey: ["missionHistory"] });
    },
  });
}

export function useCancelRequest() {
  return useMutation({
    mutationFn: async (requestId: string) => {
      if (!hasSupabaseConfig || !supabase) return;
      const { error } = await supabase.rpc("transition_mission_status", {
        p_request_id: requestId,
        p_new_status: "cancelled",
      });
      if (error) throw error;
    },
    onSuccess: (_, requestId) => {
      queryClient.invalidateQueries({ queryKey: ["mission-tracking", requestId] });
      queryClient.invalidateQueries({ queryKey: ["missionHistory"] });
      queryClient.invalidateQueries({ queryKey: ["workerMissionHistory"] });
    },
  });
}
