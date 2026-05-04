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
      if (!data.user) throw new Error("Erreur lors de la création du compte.");

      // Safety net: ensure confirmation email is sent even when Supabase "Confirm email" gate is OFF
      await supabase.auth.resend({ type: "signup", email }).catch(() => {});

      if (accountType === "worker") {
        const { error: wpError } = await supabase.from("worker_profiles").insert({
          user_id: data.user.id,
          headline: specialty ?? null,
          is_available: false,
          verification_status: "pending",
        });
        // Don't fail signup if this insert fails — user already exists in auth.users.
        // WorkerHomeScreen will retry lazily if the row is missing.
        if (wpError) console.warn("[useSignUp] worker_profiles insert failed:", wpError.message);
      }

      return data.user;
    },
  });
}
