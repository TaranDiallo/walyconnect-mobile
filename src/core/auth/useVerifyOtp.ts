import { useMutation } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type VerifyOtpInput = { phone: string; token: string };

export function useVerifyOtp() {
  return useMutation({
    mutationFn: async ({ phone, token }: VerifyOtpInput) => {
      if (!hasSupabaseConfig || !supabase) throw new Error("Non disponible en mode démo.");
      const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
      if (error) throw error;
    },
  });
}
