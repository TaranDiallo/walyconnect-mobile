import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";
import type { WalletSummary } from "@/shared/types/database";

const MOCK_WALLET: WalletSummary = {
  balance_gnf: 420_000,
  pending_gnf: 120_000,
  transactions: [
    {
      id: "txn-001",
      type: "earning",
      amount_gnf: 120_000,
      status: "pending",
      label: "Fuite sous évier",
      reference: null,
      created_at: new Date().toISOString(),
    },
    {
      id: "txn-002",
      type: "earning",
      amount_gnf: 100_000,
      status: "completed",
      label: "Installation prise",
      reference: null,
      created_at: new Date(Date.now() - 86_400_000).toISOString(),
    },
    {
      id: "txn-003",
      type: "withdrawal",
      amount_gnf: -50_000,
      status: "completed",
      label: "Retrait Orange Money",
      reference: "OM-20240423-7842",
      created_at: new Date(Date.now() - 86_400_000 * 2).toISOString(),
    },
    {
      id: "txn-004",
      type: "earning",
      amount_gnf: 200_000,
      status: "completed",
      label: "Réparation robinet",
      reference: null,
      created_at: new Date(Date.now() - 86_400_000 * 4).toISOString(),
    },
  ],
};

export function useWallet() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["wallet", user?.id],
    queryFn: async (): Promise<WalletSummary> => {
      if (!user || !hasSupabaseConfig || !supabase) return MOCK_WALLET;
      const { data, error } = await supabase.rpc("get_worker_wallet");
      if (error) throw error;
      return data as WalletSummary;
    },
    staleTime: 30_000,
  });
}

export function useRequestWithdrawal() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (amountGnf: number) => {
      if (!user || !hasSupabaseConfig || !supabase) {
        throw new Error("Non connecté");
      }
      const { data, error } = await supabase.rpc("request_withdrawal", {
        p_amount_gnf: amountGnf,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wallet", user?.id] });
    },
  });
}
