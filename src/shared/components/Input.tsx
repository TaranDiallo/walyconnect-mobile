import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type InputProps = TextInputProps & {
  label?: string;
  error?: string;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  secureToggle?: boolean;
};

export function Input({ label, error, style, leftIcon, secureToggle, secureTextEntry, ...props }: InputProps) {
  const [hidden, setHidden] = useState(secureTextEntry ?? secureToggle ?? false);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.row, error ? styles.rowError : null]}>
        {leftIcon ? (
          <Ionicons name={leftIcon} size={18} color={colors.textTertiary} style={styles.leftIcon} />
        ) : null}
        <TextInput
          {...props}
          secureTextEntry={hidden}
          style={[
            styles.input,
            leftIcon ? styles.inputWithLeft : null,
            secureToggle ? styles.inputWithRight : null,
            style,
          ]}
          placeholderTextColor={colors.textTertiary}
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
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  label: { ...typography.label, color: colors.text },
  row: {
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
  },
  rowError: { borderColor: colors.danger },
  leftIcon: { paddingLeft: spacing.lg },
  input: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    ...typography.body,
    color: colors.text,
  },
  inputWithLeft: { paddingLeft: spacing.sm },
  inputWithRight: { paddingRight: 44 },
  eyeButton: {
    position: "absolute",
    right: spacing.lg,
    height: "100%",
    justifyContent: "center",
  },
  error: { ...typography.caption, color: colors.danger },
});
