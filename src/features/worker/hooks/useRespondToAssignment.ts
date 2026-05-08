// src/features/worker/hooks/useRespondToAssignment.ts
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useRespondToAssignment() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      response,
    }: {
      assignmentId: string;
      response: "accepted" | "declined";
    }) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("request_assignments")
        .update({ status: response })
        .eq("id", assignmentId)
        .eq("worker_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requests", "incoming"] });
    },
  });
}
