import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";
import type { WorkerProfile } from "@/shared/types/database";

export function useWorkerProfile() {
  const { user } = useAuth();

  return useQuery<WorkerProfile | null>({
    queryKey: ["workerProfile", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return null;
      const { data, error } = await supabase
        .from("worker_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: Boolean(user),
  });
}

export function useToggleAvailability() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (isAvailable: boolean) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("worker_profiles")
        .update({ is_available: isAvailable })
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workerProfile"] });
    },
  });
}
