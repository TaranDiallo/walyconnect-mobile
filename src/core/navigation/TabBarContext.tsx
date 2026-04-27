import { createContext, useContext, useMemo, useRef } from "react";
import { Animated } from "react-native";

type TabBarContextValue = {
  scrollY: Animated.Value;
};

const TabBarContext = createContext<TabBarContextValue | null>(null);

export function TabBarProvider({ children }: { children: React.ReactNode }) {
  const scrollY = useRef(new Animated.Value(0)).current;

  return (
    <TabBarContext.Provider value={{ scrollY }}>
      {children}
    </TabBarContext.Provider>
  );
}

export function useTabBar() {
  const ctx = useContext(TabBarContext);
  if (!ctx) throw new Error("useTabBar must be used within TabBarProvider");
  return ctx;
}

export function useTabBarScrollHandler() {
  const { scrollY } = useTabBar();
  return useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        { useNativeDriver: false },
      ),
    [scrollY],
  );
}
