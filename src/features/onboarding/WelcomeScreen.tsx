import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { IconBadge } from "@/shared/components/IconBadge";
import { Screen } from "@/shared/components/Screen";
import { useAuth } from "@/core/auth/AuthProvider";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

export function WelcomeScreen() {
  const navigation = useNavigation<any>();
  const { setDemoRole } = useAuth();

  const openClient = () => {
    setDemoRole("client");
    navigation.navigate("ClientTabs");
  };

  const openWorker = () => {
    setDemoRole("worker");
    navigation.navigate("WorkerTabs");
  };

  return (
    <Screen contentStyle={styles.screen}>
      <View style={styles.brandRow}>
        <Image source={require("../../../assets/logos/walyConnect_logo.png")} style={styles.logo} resizeMode="contain" />
      </View>

      <View style={styles.hero}>
        <Text style={styles.title}>Services à domicile, sans friction.</Text>
        <Text style={styles.subtitle}>
          Trouvez un travailleur proche, suivez la mission, validez quand le travail est fait.
        </Text>
      </View>

      <View style={styles.preview}>
        <View style={styles.previewRow}>
          <IconBadge name="location-outline" size={38} iconSize={18} />
          <View style={styles.previewCopy}>
            <Text style={styles.previewLabel}>Adresse</Text>
            <Text style={styles.previewValue}>Nongo, Conakry</Text>
          </View>
        </View>
        <View style={styles.divider} />
        <View style={styles.previewRow}>
          <IconBadge name="construct-outline" size={38} iconSize={18} />
          <View style={styles.previewCopy}>
            <Text style={styles.previewLabel}>Service</Text>
            <Text style={styles.previewValue}>Plomberie</Text>
          </View>
        </View>
      </View>

      <View style={styles.roleStack}>
        <Pressable style={({ pressed }) => [styles.roleCard, pressed && styles.pressed]} onPress={openClient}>
          <View>
            <Text style={styles.roleTitle}>Je cherche un service</Text>
            <Text style={styles.roleText}>Créer une demande maintenant</Text>
          </View>
          <Ionicons name="arrow-forward" color={colors.text} size={20} />
        </Pressable>

        <Pressable style={({ pressed }) => [styles.roleCard, pressed && styles.pressed]} onPress={openWorker}>
          <View>
            <Text style={styles.roleTitle}>Je propose mes services</Text>
            <Text style={styles.roleText}>Recevoir des demandes proches</Text>
          </View>
          <Ionicons name="arrow-forward" color={colors.text} size={20} />
        </Pressable>
      </View>

      <AppButton label="Continuer comme client" onPress={openClient} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: 18
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 44
  },
  logo: {
    width: 176,
    height: 40
  },
  hero: {
    marginBottom: 28
  },
  title: {
    ...typography.display,
    color: colors.text,
    marginBottom: 12
  },
  subtitle: {
    ...typography.body,
    color: colors.muted
  },
  preview: {
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 22
  },
  previewRow: {
    minHeight: 66,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  previewCopy: {
    flex: 1
  },
  previewLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700"
  },
  previewValue: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 2
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: 64
  },
  roleStack: {
    gap: 10,
    marginBottom: 18
  },
  roleCard: {
    minHeight: 72,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  roleTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900"
  },
  roleText: {
    color: colors.muted,
    marginTop: 3
  },
  pressed: {
    opacity: 0.75
  }
});
