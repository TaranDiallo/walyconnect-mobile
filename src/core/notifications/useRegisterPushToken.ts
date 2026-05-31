// src/core/notifications/useRegisterPushToken.ts
import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

const EAS_PROJECT_ID = "08399447-7be2-44c4-b842-221ec69ea11e";

export function useRegisterPushToken() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user || !hasSupabaseConfig || !supabase) return;
    const sb = supabase;
    const uid = user.id;

    void (async () => {
      // Canal Android requis avant de demander la permission
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
          name: "default",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF6B35",
        });
      }

      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== "granted") return;

      const { data: tokenData } = await Notifications.getExpoPushTokenAsync({
        projectId: EAS_PROJECT_ID,
      });

      // Ne mettre à jour que si le token a changé
      const { data: profile } = await sb
        .from("profiles")
        .select("expo_push_token")
        .eq("user_id", uid)
        .single();

      if (profile?.expo_push_token === tokenData) return;

      await sb
        .from("profiles")
        .update({ expo_push_token: tokenData })
        .eq("user_id", uid);
    })();
  }, [user?.id]);
}
