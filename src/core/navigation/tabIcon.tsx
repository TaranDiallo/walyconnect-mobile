import { Ionicons } from "@expo/vector-icons";

export function tabIcon(
  active: keyof typeof Ionicons.glyphMap,
  inactive: keyof typeof Ionicons.glyphMap,
) {
  function TabBarIcon({ color, size, focused }: { color: string; size: number; focused: boolean }) {
    return <Ionicons name={focused ? active : inactive} color={color} size={size} />;
  }
  TabBarIcon.displayName = `${String(active)}TabIcon`;
  return TabBarIcon;
}
