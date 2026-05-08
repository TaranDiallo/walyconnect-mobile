import { useMutation, useQuery } from "@tanstack/react-query";
import { fixedClientProfile } from "@/data/fixtures";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";
import type { Profile } from "@/shared/types/database";

export function useProfile() {
  const { user } = useAuth();

  return useQuery<Profile | null>({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) {
        return {
          id: "demo",
          user_id: "demo",
          full_name: fixedClientProfile.name,
          account_type: "client" as const,
          phone: fixedClientProfile.phone,
          city: fixedClientProfile.city,
          email: null,
          avatar_url: null,
          onboarding_complete: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: true,
  });
}

export function useUpdateProfile() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (
      updates: Partial<Pick<Profile, "full_name" | "phone" | "city" | "email" | "avatar_url">>
    ) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
