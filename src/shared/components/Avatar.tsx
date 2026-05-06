import { Image, StyleSheet, Text, View } from "react-native";
import { useColors } from "@/shared/theme/ThemeContext";

type AvatarProps = {
  name: string;
  uri?: string | null;
  size?: number;
};

export function Avatar({ name, uri, size = 44 }: AvatarProps) {
  const colors = useColors();

  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

  const radius = size * 0.25;
  const fontSize = size * 0.38;

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.base, { width: size, height: size, borderRadius: radius }]}
      />
    );
  }

  return (
    <View style={[styles.base, { width: size, height: size, borderRadius: radius, backgroundColor: colors.primarySubtle }]}>
      <Text style={[styles.initials, { fontSize, color: colors.primaryText }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  initials: {
    fontWeight: "700",
    lineHeight: undefined,
  },
});
