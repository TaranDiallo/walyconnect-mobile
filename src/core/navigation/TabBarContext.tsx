import { createContext, useContext, useMemo, useRef } from "react";
import { Animated } from "react-native";

type TabBarContextValue = {
  scrollY: Animated.Value;
  tabBarHidden: Animated.Value;
  showTabBar: () => void;
  hideTabBar: () => void;
};

const TabBarContext = createContext<TabBarContextValue | null>(null);

export function TabBarProvider({ children }: { children: React.ReactNode }) {
  const scrollY = useRef(new Animated.Value(0)).current;
  const tabBarHidden = useRef(new Animated.Value(0)).current;

  const showTabBar = () => {
    Animated.spring(tabBarHidden, {
      toValue: 0,
      useNativeDriver: false,
      tension: 80,
      friction: 12,
    }).start();
  };

  const hideTabBar = () => {
    Animated.spring(tabBarHidden, {
      toValue: 1,
      useNativeDriver: false,
      tension: 80,
      friction: 12,
    }).start();
  };

  return (
    <TabBarContext.Provider value={{ scrollY, tabBarHidden, showTabBar, hideTabBar }}>
      {children}
    </TabBarContext.Provider>
  );
}

export function useTabBar() {
  const ctx = useContext(TabBarContext);
  if (!ctx) throw new Error("useTabBar must be used within TabBarProvider");
  return ctx;
}

/** Safe version — returns null when outside a TabBarProvider (e.g. sub-screens) */
export function useTabBarSafe() {
  return useContext(TabBarContext);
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
