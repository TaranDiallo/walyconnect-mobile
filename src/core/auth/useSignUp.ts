import { useMutation } from "@tanstack/react-query";
import type { AccountType } from "@/shared/types/database";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type SignUpInput = {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  accountType: AccountType;
  specialty?: string;
};

export function useSignUp() {
  return useMutation({
    mutationFn: async ({ email, password, fullName, phone, accountType, specialty }: SignUpInput) => {
      if (!hasSupabaseConfig || !supabase) throw new Error("Inscription non disponible en mode démo.");
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, phone, account_type: accountType, specialty },
        },
      });
      if (error) throw error;
      return data.user;
    },
  });
}
