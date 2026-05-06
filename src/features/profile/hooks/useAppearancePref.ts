import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { Appearance } from "react-native";

type AppearancePref = "system" | "light" | "dark";

const STORAGE_KEY = "@waly/appearance";

const LABELS: Record<AppearancePref, string> = {
  system: "Automatique",
  light: "Claire",
  dark: "Sombre",
};

export function useAppearancePref() {
  const [pref, setPref] = useState<AppearancePref>("system");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored === "light" || stored === "dark" || stored === "system") {
        setPref(stored);
        if (stored === "light" || stored === "dark") {
          Appearance.setColorScheme(stored);
        }
      }
    });
  }, []);

  const set = useCallback(async (next: AppearancePref) => {
    setPref(next);
    await AsyncStorage.setItem(STORAGE_KEY, next);
    if (next === "light" || next === "dark") {
      Appearance.setColorScheme(next);
    } else {
      // null resets to OS default; RN types vary by version
      Appearance.setColorScheme(null as unknown as "light");
    }
  }, []);

  return { pref, label: LABELS[pref], set };
}
