import { createContext, useContext, useMemo, useRef } from "react";
import { Animated } from "react-native";
import { floatingTabBottom, floatingTabHeight } from "@/shared/theme/spacing";

const TAB_TRAVEL = floatingTabHeight + floatingTabBottom;

type TabBarContextValue = {
  scrollY: Animated.Value;
  tabBarTranslation: Animated.AnimatedDiffClamp<number>;
};

const TabBarContext = createContext<TabBarContextValue | null>(null);

export function TabBarProvider({ children }: { children: React.ReactNode }) {
  const scrollY = useRef(new Animated.Value(0)).current;
  const tabBarTranslation = useMemo(
    () => Animated.diffClamp(scrollY, 0, TAB_TRAVEL),
    [scrollY],
  );

  return (
    <TabBarContext.Provider value={{ scrollY, tabBarTranslation }}>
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
  return Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: false },
  );
}
