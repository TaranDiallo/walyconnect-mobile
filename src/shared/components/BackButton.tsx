import { Ionicons } from "@expo/vector-icons";
import { Platform, Pressable, type StyleProp, type ViewStyle } from "react-native";
import { useColors } from "@/shared/theme/ThemeContext";

type BackButtonProps = {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export function BackButton({ onPress, style }: BackButtonProps) {
  const colors = useColors();
  const iconName = Platform.OS === "ios" ? "chevron-back" : "arrow-back";

  return (
    <Pressable onPress={onPress} hitSlop={12} style={style}>
      <Ionicons name={iconName} size={24} color={colors.primary} />
    </Pressable>
  );
}
