import { useMutation } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useDeleteAccount() {
  return useMutation({
    mutationFn: async () => {
      if (!hasSupabaseConfig || !supabase) return;

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Non authentifié");

      const res = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/delete-account`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
        }
      );

      if (!res.ok && res.status !== 204) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Erreur lors de la suppression du compte");
      }
    },
  });
}
