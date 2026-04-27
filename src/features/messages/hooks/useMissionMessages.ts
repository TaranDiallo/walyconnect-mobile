import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { fixedChatMessages, type ChatMessage } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useMissionMessages(requestId: string | undefined) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const channelRef = useRef<RealtimeChannel | null>(null);

  const query = useQuery<ChatMessage[]>({
    queryKey: ["messages", requestId],
    queryFn: async () => {
      if (!requestId || !hasSupabaseConfig || !supabase) return fixedChatMessages;
      const { data, error } = await supabase
        .from("mission_messages")
        .select("*, profiles!sender_id(full_name)")
        .eq("request_id", requestId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (data ?? []).map((m: any) => ({
        id: m.id,
        sender: m.sender_id === user?.id ? ("client" as const) : ("worker" as const),
        authorName: m.profiles?.full_name ?? "Inconnu",
        text: m.content,
        time: new Date(m.created_at).toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      }));
    },
    enabled: Boolean(requestId),
  });

  useEffect(() => {
    if (!requestId || !hasSupabaseConfig || !supabase) return;
    channelRef.current = supabase
      .channel(`messages:${requestId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "mission_messages",
          filter: `request_id=eq.${requestId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["messages", requestId] });
        }
      )
      .subscribe();
    return () => {
      channelRef.current?.unsubscribe();
    };
  }, [requestId, qc]);

  const send = useMutation({
    mutationFn: async (content: string) => {
      if (!requestId || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("mission_messages")
        .insert({ request_id: requestId, sender_id: user?.id, content });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["messages", requestId] });
    },
  });

  return { ...query, send };
}
