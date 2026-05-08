import { useMutation, useQuery } from "@tanstack/react-query";
import { fixedWorkerProfile } from "@/data/fixtures";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";
import type { WorkerProfile } from "@/shared/types/database";

type Options = { enabled?: boolean };

export function useWorkerProfile({ enabled = true }: Options = {}) {
  const { user } = useAuth();

  return useQuery<WorkerProfile | null>({
    queryKey: ["workerProfile", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return fixedWorkerProfile;
      const { data, error } = await supabase
        .from("worker_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled,
    staleTime: 60_000,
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

export function useUpdateWorkerProfile() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (
      updates: Partial<Pick<WorkerProfile,
        "headline" | "bio" | "base_city" | "service_radius_km" | "min_price" | "category_ids" | "payment_method" | "payment_number" | "services"
      >>
    ) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("worker_profiles")
        .update(updates)
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workerProfile"] });
    },
  });
}
