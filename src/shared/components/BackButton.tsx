import { Ionicons } from "@expo/vector-icons";
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii } from "@/shared/theme/spacing";

type BackButtonProps = {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export function BackButton({ onPress, style }: BackButtonProps) {
  const colors = useColors();
  const iconName = Platform.OS === "ios" ? "chevron-back" : "arrow-back";

  return (
    <Pressable onPress={onPress} hitSlop={12} style={style}>
      <View style={[styles.tile, { backgroundColor: colors.primarySubtle }]}>
        <Ionicons name={iconName} size={22} color={colors.primary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
});
