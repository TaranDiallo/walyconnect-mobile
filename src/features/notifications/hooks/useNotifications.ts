import { useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";
import type { Notification } from "@/shared/types/database";

function notifKey(userId: string) {
  return ["notifications", userId];
}

export function useNotifications() {
  const { user } = useAuth();

  const query = useQuery<Notification[]>({
    queryKey: notifKey(user?.id ?? ""),
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return [];
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as Notification[];
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (!user?.id || !hasSupabaseConfig || !supabase) return;
    const sb = supabase;
    const uid = user.id;
    // Unique name per effect invocation so RealtimeClient never returns an
    // already-subscribed channel (it deduplicates by topic name).
    const channelName = `notif-${uid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const channel = sb
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${uid}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: notifKey(uid) });
        }
      )
      .subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }, [user?.id]);

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notifKey(user?.id ?? "") }),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("user_id", user.id)
        .eq("read", false);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notifKey(user?.id ?? "") }),
  });

  const deleteOne = useMutation({
    mutationFn: async (id: string) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notifKey(user?.id ?? "") }),
  });

  const deleteAll = useMutation({
    mutationFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notifKey(user?.id ?? "") }),
  });

  const unreadCount = (query.data ?? []).filter((n) => !n.read).length;

  return { query, unreadCount, markRead, markAllRead, deleteOne, deleteAll };
}
