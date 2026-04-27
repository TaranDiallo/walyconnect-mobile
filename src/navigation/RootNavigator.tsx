import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { colors } from "@/shared/theme/colors";
import { WelcomeScreen } from "@/features/onboarding/WelcomeScreen";
import { ClientHomeScreen } from "@/features/client/ClientHomeScreen";
import { RequestDetailsScreen } from "@/features/client/RequestDetailsScreen";
import { MissionTrackingScreen } from "@/features/client/MissionTrackingScreen";
import { MissionChatScreen } from "@/features/messages/MissionChatScreen";
import { WorkerHomeScreen } from "@/features/worker/WorkerHomeScreen";
import { WorkerProfileScreen } from "@/features/worker/WorkerProfileScreen";
import { WorkerWalletScreen } from "@/features/worker/WorkerWalletScreen";
import { ProfileScreen } from "@/features/profile/ProfileScreen";
import type { ClientTabParamList, RootStackParamList, WorkerTabParamList } from "@/navigation/types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const ClientTab = createBottomTabNavigator<ClientTabParamList>();
const WorkerTab = createBottomTabNavigator<WorkerTabParamList>();

function tabIcon(name: keyof typeof Ionicons.glyphMap) {
  function TabBarIcon({ color, size }: { color: string; size: number }) {
    return <Ionicons name={name} color={color} size={size} />;
  }

  TabBarIcon.displayName = `${String(name)}TabIcon`;
  return TabBarIcon;
}

function ClientTabs() {
  return (
    <ClientTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedSoft,
        tabBarStyle: {
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
          height: 76,
          paddingTop: 8,
          paddingBottom: 14
        },
        tabBarLabelStyle: {
          fontWeight: "800",
          fontSize: 11
        }
      }}
    >
      <ClientTab.Screen
        name="ClientHome"
        component={ClientHomeScreen}
        options={{ title: "Accueil", tabBarIcon: tabIcon("search") }}
      />
      <ClientTab.Screen
        name="ClientMissions"
        component={MissionTrackingScreen}
        options={{ title: "Mission", tabBarIcon: tabIcon("location") }}
      />
      <ClientTab.Screen
        name="ClientProfile"
        component={ProfileScreen}
        options={{ title: "Profil", tabBarIcon: tabIcon("person-circle") }}
      />
    </ClientTab.Navigator>
  );
}

function WorkerTabs() {
  return (
    <WorkerTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedSoft,
        tabBarStyle: {
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
          height: 76,
          paddingTop: 8,
          paddingBottom: 14
        },
        tabBarLabelStyle: {
          fontWeight: "800",
          fontSize: 11
        }
      }}
    >
      <WorkerTab.Screen
        name="WorkerHome"
        component={WorkerHomeScreen}
        options={{ title: "Demandes", tabBarIcon: tabIcon("briefcase") }}
      />
      <WorkerTab.Screen
        name="WorkerWallet"
        component={WorkerWalletScreen}
        options={{ title: "Gains", tabBarIcon: tabIcon("wallet") }}
      />
      <WorkerTab.Screen
        name="WorkerProfileHome"
        component={WorkerProfileScreen}
        options={{ title: "Métier", tabBarIcon: tabIcon("construct") }}
      />
      <WorkerTab.Screen
        name="WorkerAccount"
        component={ProfileScreen}
        options={{ title: "Compte", tabBarIcon: tabIcon("person-circle") }}
      />
    </WorkerTab.Navigator>
  );
}

export function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      <Stack.Screen name="ClientTabs" component={ClientTabs} />
      <Stack.Screen name="WorkerTabs" component={WorkerTabs} />
      <Stack.Screen name="RequestDetails" component={RequestDetailsScreen} />
      <Stack.Screen name="MissionTracking" component={MissionTrackingScreen} />
      <Stack.Screen name="MissionChat" component={MissionChatScreen} />
      <Stack.Screen name="WorkerProfile" component={WorkerProfileScreen} />
    </Stack.Navigator>
  );
}
