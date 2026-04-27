import { useMutation } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type SignInInput = { email: string; password: string };

export function useSignIn() {
  return useMutation({
    mutationFn: async ({ email, password }: SignInInput) => {
      if (!hasSupabaseConfig || !supabase) return null;
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return null;
    },
  });
}
