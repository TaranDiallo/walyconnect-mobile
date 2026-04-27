import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { StatusPill } from "@/shared/components/StatusPill";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

const skills = ["Plomberie", "Installation", "Réparation"];
const zones = ["Ratoma", "Kipé", "Nongo"];

export function WorkerProfileScreen() {
  return (
    <Screen contentStyle={styles.screen} floatingTabBar>
      <ScreenHeader title="Profil métier" subtitle="Ce que les clients voient avant de réserver." />

      <Card style={styles.identityCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>M</Text>
        </View>
        <View style={styles.identityCopy}>
          <Text style={styles.name}>Mamadou Diallo</Text>
          <Text style={styles.meta}>Plombier · Conakry</Text>
        </View>
        <StatusPill label="À vérifier" variant="warning" />
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Services</Text>
        <View style={styles.chipRow}>
          {skills.map((skill) => (
            <View key={skill} style={styles.chip}>
              <Text style={styles.chipText}>{skill}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Zone</Text>
        <Text style={styles.bodyText}>Rayon de 8 km autour de Ratoma.</Text>
        <View style={styles.chipRow}>
          {zones.map((zone) => (
            <View key={zone} style={styles.chip}>
              <Text style={styles.chipText}>{zone}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Documents</Text>
        <View style={styles.documentRow}>
          <Ionicons name="id-card-outline" color={colors.text} size={20} />
          <Text style={styles.documentText}>{"Pièce d'identité"}</Text>
          <StatusPill label="Reçu" variant="active" />
        </View>
        <View style={styles.documentRow}>
          <Ionicons name="images-outline" color={colors.text} size={20} />
          <Text style={styles.documentText}>Photos de réalisations</Text>
          <StatusPill label="3" variant="neutral" />
        </View>
      </Card>

      <AppButton label="Modifier mon profil" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingTop: 16
  },
  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: {
    color: colors.white,
    fontWeight: "900",
    fontSize: 18
  },
  identityCopy: {
    flex: 1
  },
  name: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "900"
  },
  meta: {
    color: colors.muted,
    marginTop: 3
  },
  sectionCard: {
    marginBottom: 12
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text,
    marginBottom: 12
  },
  bodyText: {
    color: colors.muted,
    marginBottom: 12
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  chip: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  chipText: {
    color: colors.text,
    fontWeight: "800"
  },
  documentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10
  },
  documentText: {
    flex: 1,
    color: colors.text,
    fontWeight: "800"
  }
});
