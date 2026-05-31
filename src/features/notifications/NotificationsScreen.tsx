import { Ionicons } from "@expo/vector-icons";
import { useRef, useEffect } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import type { RootStackParamList } from "@/core/navigation/types";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import type { Notification } from "@/shared/types/database";
import { EmptyState } from "@/shared/components/EmptyState";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "À l'instant";
  if (mins < 60) return `Il y a ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Il y a ${hours} h`;
  return `Il y a ${Math.floor(hours / 24)} j`;
}

function NotificationItem({
  notification,
  onDelete,
  onPress,
}: {
  notification: Notification;
  onDelete: () => void;
  onPress: () => void;
}) {
  const colors = useColors();
  const swipeRef = useRef<Swipeable>(null);

  const iconName =
    notification.type === "mission"
      ? "briefcase-outline"
      : notification.type === "message"
      ? "chatbubble-outline"
      : "information-circle-outline";

  function renderRightActions() {
    return (
      <Pressable
        onPress={() => {
          swipeRef.current?.close();
          onDelete();
        }}
        style={[styles.deleteAction, { backgroundColor: colors.danger }]}
      >
        <Ionicons name="trash-outline" size={22} color={colors.white} />
      </Pressable>
    );
  }

  return (
    <Swipeable ref={swipeRef} renderRightActions={renderRightActions} overshootRight={false}>
      <Pressable
        onPress={onPress}
        style={[styles.item, { borderBottomColor: colors.border }]}
      >
        <Ionicons
          name={iconName}
          size={22}
          color={notification.read ? colors.textTertiary : colors.primary}
        />
        <View style={styles.itemContent}>
          <View style={styles.itemHeader}>
            <Text style={[styles.itemTitle, { color: colors.text }]}>
              {notification.title}
            </Text>
            {!notification.read && (
              <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
            )}
          </View>
          <Text
            style={[styles.itemBody, { color: colors.textSecondary }]}
            numberOfLines={2}
          >
            {notification.body}
          </Text>
          <Text style={[styles.itemTime, { color: colors.textTertiary }]}>
            {timeAgo(notification.created_at)}
          </Text>
        </View>
      </Pressable>
    </Swipeable>
  );
}

export function NotificationsScreen() {
  const navigation = useNavigation<Nav>();
  const colors = useColors();
  const { query, unreadCount, markRead, markAllRead, deleteOne, deleteAll } =
    useNotifications();
  const notifications = query.data ?? [];

  // Marquer tout comme lu dès l'ouverture de l'écran
  useEffect(() => {
    if (unreadCount > 0) markAllRead.mutate();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleDeleteAll() {
    Alert.alert(
      "Supprimer tout",
      "Supprimer toutes les notifications ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => deleteAll.mutate(),
        },
      ]
    );
  }

  const headerRight =
    notifications.length > 0 ? (
      <View style={styles.headerActions}>
        {unreadCount > 0 && (
          <Pressable
            onPress={() => markAllRead.mutate()}
            style={styles.headerBtn}
            accessibilityLabel="Tout marquer comme lus"
          >
            <Ionicons name="checkmark-done-outline" size={22} color={colors.primary} />
          </Pressable>
        )}
        <Pressable
          onPress={handleDeleteAll}
          style={styles.headerBtn}
          accessibilityLabel="Supprimer toutes les notifications"
        >
          <Ionicons name="trash-outline" size={22} color={colors.textSecondary} />
        </Pressable>
      </View>
    ) : undefined;

  return (
    <Screen scroll={false} padded={false} contentStyle={{ flex: 1 }}>
      <ScreenHeader
        title="Notifications"
        onBack={() => navigation.goBack()}
        right={headerRight}
        titleAlign="left"
      />
      {notifications.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          title="Aucune notification"
          description="Vous n'avez pas encore de notifications."
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <NotificationItem
              notification={item}
              onDelete={() => deleteOne.mutate(item.id)}
              onPress={() => {
                if (!item.read) markRead.mutate(item.id);
              }}
            />
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: "row", gap: spacing.sm },
  headerBtn: { padding: spacing.xs },
  item: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemContent: { flex: 1 },
  itemHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  itemTitle: { ...typography.bodyMedium, flex: 1 },
  unreadDot: { width: 6, height: 6, borderRadius: 3, marginLeft: spacing.sm },
  itemBody: { ...typography.caption, marginBottom: 2 },
  itemTime: { ...typography.caption },
  deleteAction: {
    justifyContent: "center",
    alignItems: "center",
    width: 72,
  },
});
