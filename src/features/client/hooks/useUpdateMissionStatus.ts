import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useUpdateMissionStatus() {
  return useMutation({
    mutationFn: async ({
      requestId,
      status,
    }: {
      requestId: string;
      status: string;
    }) => {
      if (!hasSupabaseConfig || !supabase) return;
      const { error } = await supabase.rpc("transition_mission_status", {
        p_request_id: requestId,
        p_new_status: status,
      });
      if (error) throw error;
    },
    onSuccess: (_, { requestId }) => {
      queryClient.invalidateQueries({ queryKey: ["mission-tracking", requestId] });
      queryClient.invalidateQueries({ queryKey: ["missionHistory"] });
      queryClient.invalidateQueries({ queryKey: ["requests", "incoming"] });
    },
  });
}
