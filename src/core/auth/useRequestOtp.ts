import { useMutation } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type RequestOtpInput = { phone: string };

export function useRequestOtp() {
  return useMutation({
    mutationFn: async ({ phone }: RequestOtpInput) => {
      if (!hasSupabaseConfig || !supabase) throw new Error("Non disponible en mode démo.");
      const { error } = await supabase.auth.signInWithOtp({ phone });
      if (error) throw error;
    },
  });
}
