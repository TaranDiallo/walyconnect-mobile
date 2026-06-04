import * as Notifications from "expo-notifications";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/core/auth/AuthProvider";
import { useRegisterPushToken } from "@/core/notifications/useRegisterPushToken";
import { TabBarProvider } from "@/core/navigation/TabBarContext";
import { queryClient } from "@/core/query";
import { ThemeProvider } from "@/shared/theme/ThemeContext";

// Module-level — takes effect before any component mounts.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function PushTokenRegistrar() {
  useRegisterPushToken();
  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <TabBarProvider>
              <PushTokenRegistrar />
              {children}
            </TabBarProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
