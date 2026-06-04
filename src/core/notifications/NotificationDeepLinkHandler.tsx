import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/core/auth/AuthProvider";
import type { RootStackParamList } from "@/core/navigation/types";

type Nav = NativeStackNavigationProp<RootStackParamList>;

type NotifData = {
  request_id?: string;
  requestId?: string;
  source?: "client" | "worker";
};

export function NotificationDeepLinkHandler() {
  const navigation = useNavigation<Nav>();
  const { accountType } = useAuth();

  useEffect(() => {
    const source = accountType === "worker" ? "worker" : "client";

    function handleResponse(response: Notifications.NotificationResponse) {
      const data = (response.notification.request.content.data ?? {}) as NotifData;
      const requestId = data.requestId ?? data.request_id;

      if (requestId) {
        navigation.navigate("MissionTracking", { source, requestId });
      } else {
        navigation.navigate("Notifications");
      }
    }

    // Cold-start: app was killed and opened via notification tap.
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) handleResponse(response);
    });

    // Warm: app in foreground or background.
    const sub = Notifications.addNotificationResponseReceivedListener(handleResponse);
    return () => sub.remove();
  }, [navigation, accountType]);

  return null;
}
