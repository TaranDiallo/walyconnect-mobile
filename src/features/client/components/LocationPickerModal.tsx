import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";
import { typography } from "@/shared/theme/typography";

type Props = {
  visible: boolean;
  current: string;
  onConfirm: (location: string) => void;
  onClose: () => void;
};

export function LocationPickerModal({ visible, current, onConfirm, onClose }: Props) {
  const colors = useColors();
  const [input, setInput] = useState(current);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const useCurrentLocation = async () => {
    setError(null);
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Accès à la localisation refusé.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const results = await Location.reverseGeocodeAsync(pos.coords);
      const geo = results[0];
      if (geo) {
        const parts = [geo.district ?? geo.subregion, geo.city].filter(Boolean);
        setInput(parts.join(", ") || (geo.formattedAddress ?? "Position actuelle"));
      }
    } catch {
      setError("Impossible de déterminer votre position.");
    } finally {
      setLocating(false);
    }
  };

  const confirm = () => {
    const trimmed = input.trim();
    if (trimmed) {
      onConfirm(trimmed);
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.kav}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />

          <Text style={[styles.title, { color: colors.text }]}>{"Lieu d'intervention"}</Text>

          <View style={[styles.inputRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Ionicons name="location-outline" size={18} color={colors.textTertiary} />
            <TextInput
              style={[styles.input, { color: colors.text }]}
              value={input}
              onChangeText={setInput}
              placeholder="Ex : Nongo, Conakry"
              placeholderTextColor={colors.textTertiary}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={confirm}
            />
            {input.length > 0 && (
              <Pressable onPress={() => setInput("")} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
              </Pressable>
            )}
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.geoButton,
              { borderColor: colors.primary, backgroundColor: colors.primarySubtle },
              pressed && styles.pressed,
            ]}
            onPress={useCurrentLocation}
            disabled={locating}
          >
            {locating ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Ionicons name="navigate" size={16} color={colors.primary} />
                <Text style={[styles.geoLabel, { color: colors.primary }]}>Utiliser ma position</Text>
              </>
            )}
          </Pressable>

          {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}

          <AppButton label="Confirmer" onPress={confirm} style={styles.cta} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  kav: {
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl + spacing.xxl,
    paddingTop: spacing.md,
    ...shadows.lg,
  },
  handle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h2,
    marginBottom: spacing.xl,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    height: 52,
    marginBottom: spacing.md,
  },
  input: {
    flex: 1,
    ...typography.body,
  },
  geoButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    height: 46,
    borderRadius: radii.xl,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  geoLabel: {
    ...typography.bodyMedium,
  },
  error: {
    ...typography.caption,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginTop: spacing.sm },
  pressed: { opacity: 0.85 },
});
