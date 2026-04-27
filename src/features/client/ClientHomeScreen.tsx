import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { IconBadge } from "@/shared/components/IconBadge";
import { Screen } from "@/shared/components/Screen";
import { nearbyWorkers, serviceCategories } from "@/data/marketplace";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

export function ClientHomeScreen() {
  const navigation = useNavigation<any>();
  const availableWorkers = nearbyWorkers.filter((worker) => worker.available);

  return (
    <Screen contentStyle={styles.screen}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Bonjour Alpha</Text>
          <Text style={styles.title}>De quoi avez-vous besoin ?</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>A</Text>
        </View>
      </View>

      <Pressable style={({ pressed }) => [styles.locationBox, pressed && styles.pressed]}>
        <Ionicons name="location" color={colors.text} size={20} />
        <View style={styles.locationCopy}>
          <Text style={styles.locationLabel}>Intervention à</Text>
          <Text style={styles.locationText}>Nongo, Conakry</Text>
        </View>
        <Ionicons name="chevron-forward" color={colors.mutedSoft} size={20} />
      </Pressable>

      <View style={styles.searchBox}>
        <Ionicons name="search" color={colors.mutedSoft} size={20} />
        <TextInput
          placeholder="Rechercher un service"
          placeholderTextColor={colors.mutedSoft}
          style={styles.searchInput}
        />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Services</Text>
      </View>

      <View style={styles.categoryGrid}>
        {serviceCategories.slice(0, 4).map((category) => (
          <Pressable
            key={category.id}
            style={({ pressed }) => [styles.categoryCard, pressed && styles.pressed]}
            onPress={() => navigation.navigate("RequestDetails", { categoryId: category.id })}
          >
            <IconBadge
              name={category.icon as keyof typeof Ionicons.glyphMap}
              color={colors.text}
              backgroundColor={colors.surfaceAlt}
              size={40}
              iconSize={20}
            />
            <Text style={styles.categoryName}>{category.name}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Disponibles maintenant</Text>
      </View>

      {availableWorkers.map((worker) => (
        <Card key={worker.id} style={styles.workerCard}>
          <View style={styles.workerRow}>
            <View style={styles.workerAvatar}>
              <Text style={styles.workerAvatarText}>{worker.name.slice(0, 1)}</Text>
            </View>
            <View style={styles.workerCopy}>
              <Text style={styles.workerName}>{worker.name}</Text>
              <Text style={styles.workerMeta}>{worker.trade} · {worker.etaMinutes} min</Text>
            </View>
            <Text style={styles.workerPrice}>{worker.priceHint}</Text>
          </View>
          <AppButton
            label="Réserver"
            onPress={() => navigation.navigate("RequestDetails", { workerId: worker.id })}
            style={styles.workerButton}
          />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingTop: 16
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22
  },
  eyebrow: {
    ...typography.caption,
    color: colors.muted,
    marginBottom: 4
  },
  title: {
    ...typography.h1,
    color: colors.text
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: {
    color: colors.white,
    fontWeight: "900"
  },
  locationBox: {
    minHeight: 66,
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12
  },
  locationCopy: {
    flex: 1
  },
  locationLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700"
  },
  locationText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 2
  },
  searchBox: {
    height: 52,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    color: colors.text,
    fontSize: 15
  },
  sectionHeader: {
    marginBottom: 12
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 26
  },
  categoryCard: {
    width: "48.5%",
    minHeight: 92,
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    justifyContent: "space-between"
  },
  categoryName: {
    color: colors.text,
    fontWeight: "900"
  },
  workerCard: {
    marginBottom: 12
  },
  workerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  workerAvatar: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  workerAvatarText: {
    color: colors.text,
    fontWeight: "900"
  },
  workerCopy: {
    flex: 1
  },
  workerName: {
    color: colors.text,
    fontWeight: "900"
  },
  workerMeta: {
    color: colors.muted,
    marginTop: 3
  },
  workerPrice: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "800",
    maxWidth: 92,
    textAlign: "right"
  },
  workerButton: {
    marginTop: 14
  },
  pressed: {
    opacity: 0.75
  }
});
