// src/shared/components/RatingModal.tsx
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = {
  visible: boolean;
  workerName: string;
  onSubmit: (rating: number) => void;
  onSkip: () => void;
  loading?: boolean;
};

export function RatingModal({ visible, workerName, onSubmit, onSkip, loading }: Props) {
  const colors = useColors();
  const [selected, setSelected] = useState(0);

  const handleSubmit = () => {
    if (selected === 0) return;
    onSubmit(selected);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onSkip}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.background }]}>
          <Text style={[styles.title, { color: colors.text }]}>
            {"Évaluer le prestataire"}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {`Comment s'est passée votre mission avec ${workerName} ?`}
          </Text>

          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setSelected(n)} hitSlop={10}>
                <Ionicons
                  name={n <= selected ? "star" : "star-outline"}
                  size={44}
                  color={n <= selected ? "#F59E0B" : colors.border}
                />
              </Pressable>
            ))}
          </View>

          <AppButton
            label="Valider"
            onPress={handleSubmit}
            disabled={selected === 0}
            loading={loading}
            style={styles.button}
          />
          <Pressable onPress={onSkip} hitSlop={8} style={styles.skipWrap} disabled={loading}>
            <Text style={[styles.skip, { color: colors.textSecondary }]}>{"Ignorer"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
  },
  card: {
    width: "100%",
    borderRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxxl,
    alignItems: "center",
    gap: spacing.lg,
  },
  title: { ...typography.h2, textAlign: "center" },
  subtitle: { ...typography.body, textAlign: "center" },
  stars: { flexDirection: "row", gap: spacing.sm, marginVertical: spacing.sm },
  button: { width: "100%" },
  skipWrap: { paddingVertical: spacing.sm },
  skip: { ...typography.body },
});
