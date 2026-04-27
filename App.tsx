import { NavigationContainer } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { AppProviders } from "@/core/providers/AppProviders";
import { RootNavigator } from "@/navigation/RootNavigator";
import { colors } from "@/shared/theme/colors";

export default function App() {
  return (
    <AppProviders>
      <NavigationContainer>
        <StatusBar style="dark" backgroundColor={colors.background} />
        <RootNavigator />
      </NavigationContainer>
    </AppProviders>
  );
}
