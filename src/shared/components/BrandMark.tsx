import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";

type BrandMarkProps = {
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export function BrandMark({ size = 52, style }: BrandMarkProps) {
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: Math.max(radii.sm, size / 4) }, style]}>
      <Text style={[styles.letter, { fontSize: size * 0.48 }]}>W</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  letter: {
    color: colors.white,
    fontWeight: "900"
  }
});
