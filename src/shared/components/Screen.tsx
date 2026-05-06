import type { ReactNode } from "react";
import { useCallback, useEffect, useRef } from "react";
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTabBarSafe } from "@/core/navigation/TabBarContext";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";
import { colors } from "@/shared/theme/colors";
import { floatingTabBottom, floatingTabHeight, spacing } from "@/shared/theme/spacing";

const FLOATING_CLEARANCE = floatingTabHeight + floatingTabBottom + spacing.xl;

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Add bottom clearance so content is not hidden behind the floating tab bar */
  floatingTabBar?: boolean;
  /** Full-width element rendered above the scroll area, inside SafeAreaView */
  banner?: ReactNode;
};

export function Screen({
  children,
  scroll = true,
  padded = true,
  style,
  contentStyle,
  floatingTabBar,
  banner,
}: ScreenProps) {
  const tabBar = useTabBarSafe();
  const showTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleShow = useCallback(() => {
    if (showTimeoutRef.current) clearTimeout(showTimeoutRef.current);
    showTimeoutRef.current = setTimeout(() => {
      tabBar?.showTabBar();
    }, 50);
  }, [tabBar]);

  const cancelAndShow = useCallback(() => {
    if (showTimeoutRef.current) {
      clearTimeout(showTimeoutRef.current);
      showTimeoutRef.current = null;
    }
    tabBar?.showTabBar();
  }, [tabBar]);

  const cancelShow = useCallback(() => {
    if (showTimeoutRef.current) {
      clearTimeout(showTimeoutRef.current);
      showTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (showTimeoutRef.current) clearTimeout(showTimeoutRef.current);
    };
  }, []);

  const content = (
    <View style={[padded && styles.padded, contentStyle]}>{children}</View>
  );

  return (
    <ErrorBoundary>
      <SafeAreaView style={[styles.safeArea, style]} edges={["top", "left", "right"]}>
        {banner}
        {scroll ? (
          <Animated.ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              floatingTabBar && styles.floatingClearance,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            {...(floatingTabBar && tabBar
              ? {
                  onScrollBeginDrag: () => {
                    tabBar.hideTabBar();
                    cancelShow();
                  },
                  onScrollEndDrag: scheduleShow,
                  onMomentumScrollBegin: cancelShow,
                  onMomentumScrollEnd: cancelAndShow,
                }
              : {})}
          >
            {content}
          </Animated.ScrollView>
        ) : (
          content
        )}
      </SafeAreaView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: spacing.huge,
  },
  floatingClearance: {
    paddingBottom: FLOATING_CLEARANCE,
  },
  padded: {
    padding: spacing.xl,
  },
});
