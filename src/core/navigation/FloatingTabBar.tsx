import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Animated, Pressable, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/shared/theme/colors";
import { shadows } from "@/shared/theme/shadows";
import { floatingTabBottom, floatingTabHeight } from "@/shared/theme/spacing";
import { useTabBar } from "./TabBarContext";

export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { tabBarHidden } = useTabBar();
  const insets = useSafeAreaInsets();
  const bottomOffset = floatingTabBottom + insets.bottom;
  const tabTravel = floatingTabHeight + floatingTabBottom + insets.bottom;
  const tabBarTranslation = tabBarHidden.interpolate({
    inputRange: [0, 1],
    outputRange: [0, tabTravel],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        { bottom: bottomOffset, transform: [{ translateY: tabBarTranslation }] },
      ]}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label = options.title ?? route.name;
        const isFocused = state.index === index;
        const iconColor = isFocused ? colors.primary : colors.textTertiary;

        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const iconComponent = options.tabBarIcon?.({
          focused: isFocused,
          color: iconColor,
          size: 22,
        });

        return (
          <Pressable
            key={route.key}
            style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
          >
            {iconComponent}
            <Text style={[styles.label, isFocused && styles.labelActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 16,
    right: 16,
    height: floatingTabHeight,
    backgroundColor: colors.surface,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
    ...shadows.lg,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 16,
    gap: 2,
  },
  tabPressed: { opacity: 0.65 },
  label: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textTertiary,
  },
  labelActive: { color: colors.primary },
});
