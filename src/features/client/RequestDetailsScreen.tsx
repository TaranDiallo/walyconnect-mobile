import { Ionicons } from "@expo/vector-icons";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { IconBadge } from "@/shared/components/IconBadge";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { fixedServiceCategories } from "@/data/fixtures";
import { useServiceCategories } from "@/features/client/hooks/useServiceCategories";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";
import type { RootStackParamList } from "@/core/navigation/types";

type RequestRoute = RouteProp<RootStackParamList, "RequestDetails">;

const urgencyOptions = ["Maintenant", "Aujourd'hui", "Planifier"] as const;

export function RequestDetailsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RequestRoute>();
  const [urgency, setUrgency] = useState<(typeof urgencyOptions)[number]>("Maintenant");
  const { data: categories } = useServiceCategories();
  const serviceCategories = categories ?? fixedServiceCategories;

  const selectedCategory = useMemo(() => {
    return serviceCategories.find((category) => category.id === route.params?.categoryId) ?? serviceCategories[0];
  }, [serviceCategories, route.params?.categoryId]);

  return (
    <Screen contentStyle={styles.screen}>
      <ScreenHeader
        title="Nouvelle demande"
        subtitle="Quelques détails suffisent pour lancer la recherche."
        onBack={() => navigation.goBack()}
      />

      <Card style={styles.categoryCard}>
        <IconBadge
          name={selectedCategory.icon as keyof typeof Ionicons.glyphMap}
          color={colors.text}
          backgroundColor={colors.surfaceAlt}
        />
        <View style={styles.categoryCopy}>
          <Text style={styles.categoryLabel}>Service</Text>
          <Text style={styles.categoryName}>{selectedCategory.name}</Text>
        </View>
      </Card>

      <View style={styles.formSection}>
        <Text style={styles.label}>Décrivez le besoin</Text>
        <TextInput
          placeholder="Ex: fuite sous évier"
          placeholderTextColor={colors.mutedSoft}
          style={[styles.input, styles.textArea]}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
      </View>

      <View style={styles.formSection}>
        <Text style={styles.label}>Adresse</Text>
        <View style={styles.inputWithIcon}>
          <Ionicons name="location" color={colors.text} size={18} />
          <TextInput
            placeholder="Nongo, Ratoma, Conakry"
            placeholderTextColor={colors.mutedSoft}
            style={styles.inputInline}
          />
        </View>
      </View>

      <View style={styles.formSection}>
        <Text style={styles.label}>Quand ?</Text>
        <View style={styles.segmented}>
          {urgencyOptions.map((option) => {
            const active = urgency === option;

            return (
              <Pressable
                key={option}
                style={[styles.segment, active && styles.segmentActive]}
                onPress={() => setUrgency(option)}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable style={({ pressed }) => [styles.photoRow, pressed && styles.pressed]}>
        <Ionicons name="camera-outline" color={colors.text} size={20} />
        <Text style={styles.photoText}>Ajouter une photo</Text>
        <Ionicons name="add" color={colors.muted} size={20} />
      </Pressable>

      <AppButton
        label="Trouver un travailleur"
        onPress={() => navigation.navigate("MissionTracking", { source: "client" })}
        style={styles.submit}
      />
      <AppButton label="Enregistrer" variant="ghost" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingTop: 16
  },
  categoryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 22
  },
  categoryCopy: {
    flex: 1
  },
  categoryLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700"
  },
  categoryName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900",
    marginTop: 2
  },
  formSection: {
    marginBottom: 18
  },
  label: {
    ...typography.caption,
    color: colors.text,
    marginBottom: 8
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 15
  },
  textArea: {
    minHeight: 116,
    paddingTop: 14,
    lineHeight: 21
  },
  inputWithIcon: {
    height: 52,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14
  },
  inputInline: {
    flex: 1,
    marginLeft: 10,
    color: colors.text,
    fontSize: 15
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.sm,
    padding: 4
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.xs,
    alignItems: "center",
    justifyContent: "center"
  },
  segmentActive: {
    backgroundColor: colors.surface
  },
  segmentText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800"
  },
  segmentTextActive: {
    color: colors.text
  },
  photoRow: {
    height: 54,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18
  },
  photoText: {
    flex: 1,
    color: colors.text,
    fontWeight: "800"
  },
  submit: {
    marginBottom: 8
  },
  pressed: {
    opacity: 0.75
  }
});
