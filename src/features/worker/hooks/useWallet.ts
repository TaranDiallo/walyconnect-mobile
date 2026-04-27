import { useQuery } from "@tanstack/react-query";
import { fixedWalletSummary } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useWallet() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["wallet", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return fixedWalletSummary;
      // TODO: query payments/payouts table when available
      return fixedWalletSummary;
    },
    staleTime: 60_000,
  });
}
