import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "@/core/auth";
import { ClientHomeScreen } from "@/features/client/ClientHomeScreen";
import { MissionTrackingScreen } from "@/features/client/MissionTrackingScreen";
import { RequestDetailsScreen } from "@/features/client/RequestDetailsScreen";
import { MissionChatScreen } from "@/features/messages/MissionChatScreen";
import { OtpVerifyScreen } from "@/features/onboarding/OtpVerifyScreen";
import { PhoneEntryScreen } from "@/features/onboarding/PhoneEntryScreen";
import { SignupClientScreen } from "@/features/onboarding/SignupClientScreen";
import { SignupRoleScreen } from "@/features/onboarding/SignupRoleScreen";
import { SignupWorkerScreen } from "@/features/onboarding/SignupWorkerScreen";
import { WelcomeScreen } from "@/features/onboarding/WelcomeScreen";
import { ProfileScreen } from "@/features/profile/ProfileScreen";
import { WorkerHomeScreen } from "@/features/worker/WorkerHomeScreen";
import { WorkerProfileScreen } from "@/features/worker/WorkerProfileScreen";
import { WorkerWalletScreen } from "@/features/worker/WorkerWalletScreen";
import { FloatingTabBar } from "./FloatingTabBar";
import { tabIcon } from "./tabIcon";
import type {
  AuthStackParamList,
  ClientTabParamList,
  OnboardingStackParamList,
  RootStackParamList,
  WorkerTabParamList,
} from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const OnboardingStack = createNativeStackNavigator<OnboardingStackParamList>();
const ClientTab = createBottomTabNavigator<ClientTabParamList>();
const WorkerTab = createBottomTabNavigator<WorkerTabParamList>();

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Welcome" component={WelcomeScreen} />
      <AuthStack.Screen name="PhoneEntry" component={PhoneEntryScreen} />
      <AuthStack.Screen name="OtpVerify" component={OtpVerifyScreen} />
    </AuthStack.Navigator>
  );
}

function OnboardingNavigator() {
  return (
    <OnboardingStack.Navigator screenOptions={{ headerShown: false }}>
      <OnboardingStack.Screen name="SignupRole" component={SignupRoleScreen} />
      <OnboardingStack.Screen name="SignupClient" component={SignupClientScreen} />
      <OnboardingStack.Screen name="SignupWorker" component={SignupWorkerScreen} />
    </OnboardingStack.Navigator>
  );
}

function ClientTabs() {
  return (
    <ClientTab.Navigator
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <ClientTab.Screen
        name="ClientHome"
        component={ClientHomeScreen}
        options={{ title: "Accueil", tabBarIcon: tabIcon("search", "search-outline") }}
      />
      <ClientTab.Screen
        name="ClientMissions"
        component={MissionTrackingScreen}
        options={{ title: "Mission", tabBarIcon: tabIcon("location", "location-outline") }}
      />
      <ClientTab.Screen
        name="ClientProfile"
        component={ProfileScreen}
        options={{ title: "Profil", tabBarIcon: tabIcon("person-circle", "person-circle-outline") }}
      />
    </ClientTab.Navigator>
  );
}

function WorkerTabs() {
  return (
    <WorkerTab.Navigator
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <WorkerTab.Screen
        name="WorkerHome"
        component={WorkerHomeScreen}
        options={{ title: "Demandes", tabBarIcon: tabIcon("briefcase", "briefcase-outline") }}
      />
      <WorkerTab.Screen
        name="WorkerWallet"
        component={WorkerWalletScreen}
        options={{ title: "Gains", tabBarIcon: tabIcon("wallet", "wallet-outline") }}
      />
      <WorkerTab.Screen
        name="WorkerProfileHome"
        component={WorkerProfileScreen}
        options={{ title: "Métier", tabBarIcon: tabIcon("construct", "construct-outline") }}
      />
      <WorkerTab.Screen
        name="WorkerAccount"
        component={ProfileScreen}
        options={{ title: "Compte", tabBarIcon: tabIcon("person-circle", "person-circle-outline") }}
      />
    </WorkerTab.Navigator>
  );
}

export function RootNavigator() {
  const { session, demoRole, loading, accountType, onboardingComplete } = useAuth();

  if (loading) return null;

  // No Supabase config — demo mode bypasses OTP entirely
  if (demoRole) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {demoRole === "worker" ? (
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

  if (!session) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Auth" component={AuthNavigator} />
      </Stack.Navigator>
    );
  }

  if (!onboardingComplete) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Onboarding" component={OnboardingNavigator} />
      </Stack.Navigator>
    );
  }

  const isWorker = accountType === "worker";
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {isWorker ? (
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
