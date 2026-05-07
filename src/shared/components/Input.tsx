import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type InputProps = TextInputProps & {
  label?: string;
  error?: string;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  secureToggle?: boolean;
};

export function Input({ label, error, style, leftIcon, secureToggle, secureTextEntry, multiline, ...props }: InputProps) {
  const colors = useColors();
  const [hidden, setHidden] = useState(secureToggle ?? false);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={[styles.label, { color: colors.text }]}>{label}</Text> : null}
      <View style={[
        styles.row,
        { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
        multiline && styles.rowMultiline,
      ]}>
        {leftIcon ? (
          <Ionicons name={leftIcon} size={18} color={colors.textTertiary} style={[styles.leftIcon, multiline && styles.leftIconTop]} />
        ) : null}
        <TextInput
          {...props}
          multiline={multiline}
          secureTextEntry={hidden}
          style={[
            styles.input,
            { color: colors.text },
            multiline && styles.inputMultiline,
            leftIcon ? styles.inputWithLeft : null,
            secureToggle ? styles.inputWithRight : null,
            style,
          ]}
          placeholderTextColor={colors.textTertiary}
          textAlignVertical={multiline ? "top" : undefined}
        />
        {secureToggle ? (
          <Pressable onPress={() => setHidden((h) => !h)} style={styles.eyeButton} hitSlop={8}>
            <Ionicons
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={18}
              color={colors.textTertiary}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  label: { ...typography.label },
  row: {
    height: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  rowMultiline: {
    height: undefined,
    minHeight: 52,
    alignItems: "flex-start",
    paddingVertical: spacing.md,
  },
  leftIcon: { marginLeft: spacing.lg },
  leftIconTop: { marginTop: 2 },
  inputMultiline: { paddingVertical: 0, minHeight: 64 },
  input: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    ...typography.body,
  },
  inputWithLeft: { paddingLeft: spacing.sm },
  inputWithRight: { paddingRight: 44 },
  eyeButton: {
    position: "absolute",
    right: spacing.lg,
    height: "100%",
    justifyContent: "center",
  },
  error: { ...typography.caption },
});
