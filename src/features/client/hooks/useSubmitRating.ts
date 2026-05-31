// src/features/client/hooks/useSubmitRating.ts
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useSubmitRating() {
  return useMutation({
    mutationFn: async ({
      requestId,
      rating,
    }: {
      requestId: string;
      rating: number;
    }) => {
      if (!hasSupabaseConfig || !supabase) return;
      const { error } = await supabase.rpc("submit_rating", {
        p_request_id: requestId,
        p_rating: rating,
      });
      if (error) throw error;
    },
    onSuccess: (_, { requestId }) => {
      queryClient.invalidateQueries({ queryKey: ["missionHistory"] });
      queryClient.invalidateQueries({ queryKey: ["mission-tracking", requestId] });
    },
  });
}
