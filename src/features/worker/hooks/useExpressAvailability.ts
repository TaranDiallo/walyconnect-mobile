import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useExpressAvailability() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase.rpc("express_worker_availability", {
        p_assignment_id: assignmentId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requests", "incoming"] });
    },
  });
}
