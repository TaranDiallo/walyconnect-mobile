import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import { Alert, Platform } from "react-native";

const STORAGE_KEY = "notifications_enabled";

export function useNotificationPrefs() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((val) => {
      setEnabled(val === "true");
      setLoading(false);
    });
  }, []);

  const toggle = useCallback(async (next: boolean) => {
    // Flip the switch immediately for a fluid feel
    setEnabled(next);

    if (next && Platform.OS !== "web") {
      const result = await Notifications.requestPermissionsAsync();
      if (!(result as { granted?: boolean }).granted) {
        // Permission denied — revert
        setEnabled(false);
        await AsyncStorage.setItem(STORAGE_KEY, "false");
        Alert.alert(
          "Notifications désactivées",
          "Autorisez les notifications dans les réglages de votre appareil pour activer cette option.",
          [{ text: "OK" }]
        );
        return;
      }
    }

    await AsyncStorage.setItem(STORAGE_KEY, String(next));
  }, []);

  return { enabled, loading, toggle };
}
