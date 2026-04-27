import { StyleSheet, View } from "react-native";
import { colors } from "@/shared/theme/colors";

export function Divider() {
  return <View style={styles.line} />;
}

const styles = StyleSheet.create({
  line: {
    height: 1,
    backgroundColor: colors.border,
  },
});
