import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useRetryServiceRequest() {
  return useMutation({
    mutationFn: async (originalRequestId: string): Promise<string> => {
      if (!hasSupabaseConfig || !supabase) throw new Error("Non disponible en mode démo");

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Non authentifié");

      const { data: original, error: fetchError } = await supabase
        .from("service_requests")
        .select("category_id, title, description, address, city, location, urgency, estimated_price")
        .eq("id", originalRequestId)
        .single();
      if (fetchError || !original) throw fetchError ?? new Error("Demande introuvable");

      const { data, error: createError } = await supabase
        .from("service_requests")
        .insert({
          client_id:       user.id,
          category_id:     original.category_id,
          title:           original.title,
          description:     original.description,
          address:         original.address,
          city:            original.city,
          location:        original.location,
          urgency:         original.urgency,
          estimated_price: original.estimated_price,
          status:          "searching",
        })
        .select("id")
        .single();
      if (createError) throw createError;
      return data.id as string;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["missionHistory"] });
    },
  });
}
