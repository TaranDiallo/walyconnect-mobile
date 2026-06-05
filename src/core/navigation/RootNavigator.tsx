import { ActivityIndicator, Image, StyleSheet, View } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "@/core/auth";
import { useColors } from "@/shared/theme/ThemeContext";
import { ClientHomeScreen } from "@/features/client/ClientHomeScreen";
import { ClientMissionsScreen } from "@/features/client/ClientMissionsScreen";
import { MissionTrackingScreen } from "@/features/client/MissionTrackingScreen";
import { RequestDetailsScreen } from "@/features/client/RequestDetailsScreen";
import { MissionChatScreen } from "@/features/messages/MissionChatScreen";
import { OtpVerifyScreen } from "@/features/onboarding/OtpVerifyScreen";
import { PhoneEntryScreen } from "@/features/onboarding/PhoneEntryScreen";
import { SignupClientScreen } from "@/features/onboarding/SignupClientScreen";
import { SignupRoleScreen } from "@/features/onboarding/SignupRoleScreen";
import { SignupWorkerScreen } from "@/features/onboarding/SignupWorkerScreen";
import { WelcomeScreen } from "@/features/onboarding/WelcomeScreen";
import { MissionDetailScreen } from "@/features/client/MissionDetailScreen";
import { MissionHistoryScreen } from "@/features/client/MissionHistoryScreen";
import { EditProfileScreen } from "@/features/profile/EditProfileScreen";
import { EditWorkerProfileScreen } from "@/features/worker/EditWorkerProfileScreen";
import { WorkerRequestDetailScreen } from "@/features/worker/WorkerRequestDetailScreen";
import { NearbyMapScreen } from "@/features/client/NearbyMapScreen";
import { WorkerPublicProfileScreen } from "@/features/worker/WorkerPublicProfileScreen";
import { NotificationsScreen } from "@/features/notifications/NotificationsScreen";
import { ProfileScreen } from "@/features/profile/ProfileScreen";
import { WorkerHomeScreen } from "@/features/worker/WorkerHomeScreen";
import { WorkerProfileScreen } from "@/features/worker/WorkerProfileScreen";
import { WorkerWalletScreen } from "@/features/worker/WorkerWalletScreen";
import { NotificationDeepLinkHandler } from "@/core/notifications/NotificationDeepLinkHandler";
import { FloatingTabBar } from "./FloatingTabBar";
import { tabIcon } from "./tabIcon";
import type {
  AppTabParamList,
  AuthStackParamList,
  OnboardingStackParamList,
  RootStackParamList,
} from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const OnboardingStack = createNativeStackNavigator<OnboardingStackParamList>();
const AppTab = createBottomTabNavigator<AppTabParamList>();

function SplashView() {
  const colors = useColors();
  return (
    <View style={[splashStyles.container, { backgroundColor: colors.surface }]}>
      <Image
        source={require("../../../assets/logos/walyConnect_logo.png")}
        style={splashStyles.logo}
        resizeMode="contain"
      />
      <ActivityIndicator color={colors.primary} style={splashStyles.spinner} />
    </View>
  );
}

const splashStyles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
  logo: { width: 200, height: 48, marginBottom: 32 },
  spinner: {},
});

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

function AppTabs() {
  const { demoRole, accountType } = useAuth();
  const isWorker = demoRole === "worker" || accountType === "worker";

  return (
    <>
      <NotificationDeepLinkHandler />
      <AppTab.Navigator
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{ headerShown: false }}
      >
      {isWorker ? (
        <>
          <AppTab.Screen
            name="WorkerHome"
            component={WorkerHomeScreen}
            options={{ title: "Demandes", tabBarIcon: tabIcon("briefcase", "briefcase-outline") }}
          />
          <AppTab.Screen
            name="WorkerWallet"
            component={WorkerWalletScreen}
            options={{ title: "Portefeuille", tabBarIcon: tabIcon("wallet", "wallet-outline") }}
          />
          <AppTab.Screen
            name="WorkerProfileHome"
            component={WorkerProfileScreen}
            options={{ title: "Métier", tabBarIcon: tabIcon("construct", "construct-outline") }}
          />
        </>
      ) : (
        <>
          <AppTab.Screen
            name="ClientHome"
            component={ClientHomeScreen}
            options={{ title: "Accueil", tabBarIcon: tabIcon("search", "search-outline") }}
          />
          <AppTab.Screen
            name="ClientMissions"
            component={ClientMissionsScreen}
            options={{ title: "Mission", tabBarIcon: tabIcon("location", "location-outline") }}
          />
        </>
      )}
      <AppTab.Screen
        name="AppProfile"
        component={ProfileScreen}
        options={{ title: isWorker ? "Compte" : "Profil", tabBarIcon: tabIcon("person-circle", "person-circle-outline") }}
      />
      </AppTab.Navigator>
    </>
  );
}

export function RootNavigator() {
  const { session, demoRole, loading, onboardingComplete } = useAuth();

  if (loading) return <SplashView />;

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!demoRole && !session ? (
        <Stack.Screen name="Auth" component={AuthNavigator} />
      ) : !demoRole && !onboardingComplete ? (
        <Stack.Screen name="Onboarding" component={OnboardingNavigator} />
      ) : (
        <>
          <Stack.Screen name="AppTabs" component={AppTabs} />
          <Stack.Screen name="RequestDetails" component={RequestDetailsScreen} />
          <Stack.Screen name="MissionTracking" component={MissionTrackingScreen} />
          <Stack.Screen name="MissionChat" component={MissionChatScreen} />
          <Stack.Screen name="WorkerProfile" component={WorkerProfileScreen} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
          <Stack.Screen name="EditWorkerProfile" component={EditWorkerProfileScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="MissionHistory" component={MissionHistoryScreen} />
          <Stack.Screen name="MissionDetail" component={MissionDetailScreen} />
          <Stack.Screen name="WorkerRequestDetail" component={WorkerRequestDetailScreen} />
          <Stack.Screen name="WorkerPublicProfile" component={WorkerPublicProfileScreen} />
          <Stack.Screen name="NearbyMap" component={NearbyMapScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}
