import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "@/core/auth/AuthProvider";
import { ClientHomeScreen } from "@/features/client/ClientHomeScreen";
import { MissionTrackingScreen } from "@/features/client/MissionTrackingScreen";
import { RequestDetailsScreen } from "@/features/client/RequestDetailsScreen";
import { MissionChatScreen } from "@/features/messages/MissionChatScreen";
import { WelcomeScreen } from "@/features/onboarding/WelcomeScreen";
import { ProfileScreen } from "@/features/profile/ProfileScreen";
import { WorkerHomeScreen } from "@/features/worker/WorkerHomeScreen";
import { WorkerProfileScreen } from "@/features/worker/WorkerProfileScreen";
import { WorkerWalletScreen } from "@/features/worker/WorkerWalletScreen";
import { colors } from "@/shared/theme/colors";
import type { ClientTabParamList, RootStackParamList, WorkerTabParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const ClientTab = createBottomTabNavigator<ClientTabParamList>();
const WorkerTab = createBottomTabNavigator<WorkerTabParamList>();

const TAB_BAR_STYLE = {
  screenOptions: {
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.textTertiary,
    tabBarStyle: {
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
      height: 76,
      paddingTop: 8,
      paddingBottom: 14,
    },
    tabBarLabelStyle: {
      fontSize: 11,
      fontWeight: "600" as const,
    },
  },
};

function tabIcon(name: keyof typeof Ionicons.glyphMap) {
  function TabBarIcon({ color, size }: { color: string; size: number }) {
    return <Ionicons name={name} color={color} size={size} />;
  }
  TabBarIcon.displayName = `${String(name)}TabIcon`;
  return TabBarIcon;
}

function ClientTabs() {
  return (
    <ClientTab.Navigator {...TAB_BAR_STYLE}>
      <ClientTab.Screen name="ClientHome" component={ClientHomeScreen} options={{ title: "Accueil", tabBarIcon: tabIcon("search") }} />
      <ClientTab.Screen name="ClientMissions" component={MissionTrackingScreen} options={{ title: "Mission", tabBarIcon: tabIcon("location") }} />
      <ClientTab.Screen name="ClientProfile" component={ProfileScreen} options={{ title: "Profil", tabBarIcon: tabIcon("person-circle") }} />
    </ClientTab.Navigator>
  );
}

function WorkerTabs() {
  return (
    <WorkerTab.Navigator {...TAB_BAR_STYLE}>
      <WorkerTab.Screen name="WorkerHome" component={WorkerHomeScreen} options={{ title: "Demandes", tabBarIcon: tabIcon("briefcase") }} />
      <WorkerTab.Screen name="WorkerWallet" component={WorkerWalletScreen} options={{ title: "Gains", tabBarIcon: tabIcon("wallet") }} />
      <WorkerTab.Screen name="WorkerProfileHome" component={WorkerProfileScreen} options={{ title: "Métier", tabBarIcon: tabIcon("construct") }} />
      <WorkerTab.Screen name="WorkerAccount" component={ProfileScreen} options={{ title: "Compte", tabBarIcon: tabIcon("person-circle") }} />
    </WorkerTab.Navigator>
  );
}

export function RootNavigator() {
  const { session, demoRole, loading, accountType } = useAuth();

  if (loading) return null;

  const isAuthenticated = Boolean(session || demoRole);
  const isWorker =
    demoRole === "worker" ||
    accountType === "worker";

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!isAuthenticated ? (
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
      ) : isWorker ? (
        <>
          <Stack.Screen name="WorkerTabs" component={WorkerTabs} />
          <Stack.Screen name="MissionTracking" component={MissionTrackingScreen} />
          <Stack.Screen name="MissionChat" component={MissionChatScreen} />
          <Stack.Screen name="WorkerProfile" component={WorkerProfileScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="ClientTabs" component={ClientTabs} />
          <Stack.Screen name="RequestDetails" component={RequestDetailsScreen} />
          <Stack.Screen name="MissionTracking" component={MissionTrackingScreen} />
          <Stack.Screen name="MissionChat" component={MissionChatScreen} />
          <Stack.Screen name="WorkerProfile" component={WorkerProfileScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}
