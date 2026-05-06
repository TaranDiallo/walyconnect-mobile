import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { Appearance, useColorScheme } from "react-native";
import { colors as colorsLight } from "./colors";
import { colorsDark } from "./colorsDark";

type Colors = typeof colorsLight;

const ThemeContext = createContext<Colors>(colorsLight);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();

  useEffect(() => {
    AsyncStorage.getItem("@waly/appearance").then((stored) => {
      if (stored === "light" || stored === "dark") {
        Appearance.setColorScheme(stored);
      } else if (stored === "system") {
        Appearance.setColorScheme(null as unknown as "light");
      }
    });
  }, []);

  const activeColors = scheme === "dark" ? colorsDark : colorsLight;

  return (
    <ThemeContext.Provider value={activeColors as Colors}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useColors() {
  return useContext(ThemeContext);
}
