import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";

type IconBadgeProps = {
  name: keyof typeof Ionicons.glyphMap;
  color?: string;
  backgroundColor?: string;
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
};

export function IconBadge({
  name,
  color = colors.primary,
  backgroundColor = colors.primarySubtle,
  size = 44,
  iconSize = 21,
  style
}: IconBadgeProps) {
  return (
    <View style={[styles.badge, { width: size, height: size, backgroundColor }, style]}>
      <Ionicons name={name} color={color} size={iconSize} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center"
  }
});
