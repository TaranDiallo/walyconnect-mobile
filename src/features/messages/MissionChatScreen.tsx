import { Ionicons } from "@expo/vector-icons";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { activeMission, missionMessages, type MissionMessage } from "@/data/marketplace";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";
import type { RootStackParamList } from "@/core/navigation/types";

type ChatRoute = RouteProp<RootStackParamList, "MissionChat">;

export function MissionChatScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<ChatRoute>();
  const currentRole = route.params?.source ?? "client";
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<MissionMessage[]>(missionMessages);

  const recipientName = currentRole === "client" ? activeMission.workerName : "Alpha Diallo";

  const canSend = draft.trim().length > 0;

  const chatTitle = useMemo(() => {
    return currentRole === "client" ? activeMission.workerName : "Client";
  }, [currentRole]);

  const sendMessage = () => {
    if (!canSend) {
      return;
    }

    setMessages((current) => [
      ...current,
      {
        id: `local-${Date.now()}`,
        sender: currentRole,
        authorName: currentRole === "client" ? "Alpha Diallo" : activeMission.workerName,
        text: draft.trim(),
        time: "Maintenant"
      }
    ]);
    setDraft("");
  };

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <ScreenHeader
        title={chatTitle}
        subtitle={`Mission · ${activeMission.category}`}
        onBack={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.chatShell}
        keyboardVerticalOffset={12}
      >
        <View style={styles.contextBar}>
          <Ionicons name="shield-checkmark-outline" color={colors.primary} size={18} />
          <Text style={styles.contextText}>Conversation liée à la mission en cours avec {recipientName}.</Text>
        </View>

        <ScrollView contentContainerStyle={styles.messages} showsVerticalScrollIndicator={false}>
          {messages.map((message) => {
            const mine = message.sender === currentRole;

            return (
              <View key={message.id} style={[styles.messageRow, mine && styles.messageRowMine]}>
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                  <Text style={[styles.messageText, mine && styles.messageTextMine]}>{message.text}</Text>
                  <Text style={[styles.messageTime, mine && styles.messageTimeMine]}>{message.time}</Text>
                </View>
              </View>
            );
          })}
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Écrire un message"
            placeholderTextColor={colors.mutedSoft}
            style={styles.input}
            multiline
          />
          <Pressable
            onPress={sendMessage}
            disabled={!canSend}
            style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
          >
            <Ionicons name="send" color={colors.white} size={18} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: 16
  },
  chatShell: {
    flex: 1
  },
  contextBar: {
    minHeight: 46,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySubtle,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12
  },
  contextText: {
    flex: 1,
    color: colors.text,
    fontSize: 12,
    fontWeight: "700"
  },
  messages: {
    paddingBottom: 14,
    gap: 8
  },
  messageRow: {
    flexDirection: "row",
    justifyContent: "flex-start"
  },
  messageRowMine: {
    justifyContent: "flex-end"
  },
  bubble: {
    maxWidth: "82%",
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  bubbleMine: {
    backgroundColor: colors.primary
  },
  bubbleOther: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border
  },
  messageText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 21
  },
  messageTextMine: {
    color: colors.white
  },
  messageTime: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 5
  },
  messageTimeMine: {
    color: "rgba(255,255,255,0.72)"
  },
  composer: {
    minHeight: 56,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: 14,
    paddingRight: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  input: {
    flex: 1,
    maxHeight: 96,
    color: colors.text,
    fontSize: 15,
    paddingVertical: 10
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  sendButtonDisabled: {
    opacity: 0.45
  }
});
