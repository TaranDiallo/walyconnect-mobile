import * as Linking from "expo-linking";
import { useEffect } from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "@/core/auth";
import { ClientHomeScreen } from "@/features/client/ClientHomeScreen";
import { MissionTrackingScreen } from "@/features/client/MissionTrackingScreen";
import { RequestDetailsScreen } from "@/features/client/RequestDetailsScreen";
import { MissionChatScreen } from "@/features/messages/MissionChatScreen";
import { ForgotPasswordScreen } from "@/features/onboarding/ForgotPasswordScreen";
import { LoginScreen } from "@/features/onboarding/LoginScreen";
import { ResetPasswordScreen } from "@/features/onboarding/ResetPasswordScreen";
import { SignupClientScreen } from "@/features/onboarding/SignupClientScreen";
import { SignupRoleScreen } from "@/features/onboarding/SignupRoleScreen";
import { SignupWorkerScreen } from "@/features/onboarding/SignupWorkerScreen";
import { WelcomeScreen } from "@/features/onboarding/WelcomeScreen";
import { ProfileScreen } from "@/features/profile/ProfileScreen";
import { WorkerHomeScreen } from "@/features/worker/WorkerHomeScreen";
import { WorkerProfileScreen } from "@/features/worker/WorkerProfileScreen";
import { WorkerWalletScreen } from "@/features/worker/WorkerWalletScreen";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { navigationRef } from "./navigationRef";
import { FloatingTabBar } from "./FloatingTabBar";
import { tabIcon } from "./tabIcon";
import type {
  AuthStackParamList,
  ClientTabParamList,
  RootStackParamList,
  WorkerTabParamList,
} from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const ClientTab = createBottomTabNavigator<ClientTabParamList>();
const WorkerTab = createBottomTabNavigator<WorkerTabParamList>();

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Welcome" component={WelcomeScreen} />
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="SignupRole" component={SignupRoleScreen} />
      <AuthStack.Screen name="SignupClient" component={SignupClientScreen} />
      <AuthStack.Screen name="SignupWorker" component={SignupWorkerScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </AuthStack.Navigator>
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
  const { session, demoRole, loading, accountType } = useAuth();

  useEffect(() => {
    if (!hasSupabaseConfig || !supabase) return;

    const handleUrl = async (url: string) => {
      if (!url.startsWith("walyconnect://auth/")) return;
      const isReset = url.includes("/auth/reset");
      const parsed = Linking.parse(url);
      const code = parsed.queryParams?.code as string | undefined;

      if (code) {
        await supabase!.auth.exchangeCodeForSession(code).catch(() => {});
      } else {
        const fragment = url.split("#")[1];
        if (fragment) {
          const params = Object.fromEntries(new URLSearchParams(fragment));
          const { access_token, refresh_token } = params;
          if (access_token && refresh_token) {
            await supabase!.auth.setSession({ access_token, refresh_token }).catch(() => {});
          }
        }
      }

      if (isReset && navigationRef.isReady()) {
        navigationRef.navigate("ResetPassword");
      }
    };

    Linking.getInitialURL().then((url: string | null) => {
      if (url) handleUrl(url);
    });

    const sub = Linking.addEventListener("url", ({ url }: { url: string }) => {
      handleUrl(url);
    });
    return () => sub.remove();
  }, []);

  if (loading) return null;

  const isAuthenticated = Boolean(session || demoRole);
  const isWorker = demoRole === "worker" || accountType === "worker";

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!isAuthenticated ? (
        <Stack.Screen name="Auth" component={AuthNavigator} />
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
      <Stack.Screen
        name="ResetPassword"
        component={ResetPasswordScreen}
        options={{ presentation: "modal" }}
      />
    </Stack.Navigator>
  );
}
