import { useQuery } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export type RequestDetail = {
  requestId: string;
  title: string;
  description: string;
  address: string;
  urgency: string;
  estimatedPrice: number | null;
  scheduledFor: string | null;
  categoryName: string;
  categoryIcon: string | null;
  clientId: string;
  clientName: string;
  clientPhone: string | null;
  clientAvatar: string | null;
};

type RpcRow = {
  request_id: string;
  title: string;
  description: string;
  address: string;
  urgency: string;
  estimated_price: number | null;
  scheduled_for: string | null;
  category_name: string;
  category_icon: string | null;
  client_id: string;
  client_name: string;
  client_phone: string | null;
  client_avatar: string | null;
};

const mockDetail: RequestDetail = {
  requestId: "req-001",
  title: "Fuite sous évier",
  description: "Fuite au niveau du joint sous l'évier de la cuisine. L'eau coule en permanence depuis hier soir.",
  address: "Ratoma, Conakry",
  urgency: "now",
  estimatedPrice: 100000,
  scheduledFor: null,
  categoryName: "Plomberie",
  categoryIcon: "water",
  clientId: "demo-client",
  clientName: "Alpha Diallo",
  clientPhone: "+224 612 34 56 78",
  clientAvatar: null,
};

export function useRequestDetail(requestId: string) {
  const { user } = useAuth();

  return useQuery<RequestDetail>({
    queryKey: ["request", "detail", requestId],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return mockDetail;
      const { data, error } = await supabase.rpc("get_request_detail", {
        p_request_id: requestId,
      });
      if (error) throw error;
      const row = ((data as RpcRow[]) ?? [])[0];
      if (!row) throw new Error("Request not found");
      return {
        requestId: row.request_id,
        title: row.title,
        description: row.description,
        address: row.address,
        urgency: row.urgency,
        estimatedPrice: row.estimated_price,
        scheduledFor: row.scheduled_for,
        categoryName: row.category_name,
        categoryIcon: row.category_icon,
        clientId: row.client_id,
        clientName: row.client_name,
        clientPhone: row.client_phone,
        clientAvatar: row.client_avatar,
      };
    },
    staleTime: 60_000,
  });
}
