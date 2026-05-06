import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StyleSheet, Text, View } from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { EmptyState } from "@/shared/components/EmptyState";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Notification = {
  id: string;
  type: "mission" | "message" | "system";
  title: string;
  body: string;
  time: string;
  read: boolean;
};

const MOCK_NOTIFICATIONS: Notification[] = [
  { id: "1", type: "mission", title: "Demande acceptée", body: "Mamadou Diallo a accepté votre demande de plomberie.", time: "Il y a 5 min", read: false },
  { id: "2", type: "message", title: "Nouveau message", body: "Vous avez un nouveau message de Fatoumata Barry.", time: "Il y a 23 min", read: false },
  { id: "3", type: "mission", title: "Travailleur en route", body: "Votre plombier arrive dans 12 min.", time: "Il y a 1 h", read: true },
  { id: "4", type: "system", title: "Bienvenue sur WalyConnect", body: "Trouvez des prestataires qualifiés près de chez vous.", time: "Hier", read: true },
];

type Nav = NativeStackNavigationProp<RootStackParamList>;

function NotificationItem({ notification }: { notification: Notification }) {
  const iconName =
    notification.type === "mission"
      ? "briefcase-outline"
      : notification.type === "message"
      ? "chatbubble-outline"
      : "information-circle-outline";
  const iconColor = notification.read ? colors.textTertiary : colors.primary;

  return (
    <View style={styles.item}>
      <Ionicons name={iconName} size={22} color={iconColor} />
      <View style={styles.itemContent}>
        <View style={styles.itemHeader}>
          <Text style={styles.itemTitle}>{notification.title}</Text>
          {!notification.read && <View style={styles.unreadDot} />}
        </View>
        <Text style={styles.itemBody} numberOfLines={2}>{notification.body}</Text>
        <Text style={styles.itemTime}>{notification.time}</Text>
      </View>
    </View>
  );
}

export function NotificationsScreen() {
  const navigation = useNavigation<Nav>();

  return (
    <Screen>
      <ScreenHeader title="Notifications" onBack={() => navigation.goBack()} />
      {MOCK_NOTIFICATIONS.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          title="Aucune notification"
          description="Vous n'avez pas encore de notifications."
        />
      ) : (
        <View>
          {MOCK_NOTIFICATIONS.map((notif) => (
            <NotificationItem key={notif.id} notification={notif} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    alignItems: "flex-start",
  },
  itemContent: { flex: 1 },
  itemHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  itemTitle: { ...typography.bodyMedium, color: colors.text, flex: 1 },
  unreadDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginLeft: spacing.sm,
  },
  itemBody: { ...typography.caption, color: colors.textSecondary, marginBottom: 2 },
  itemTime: { ...typography.caption, color: colors.textTertiary },
});
