# Authentication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the authentication flow — email confirmation banner, password reset, worker profile init, and deep link handling.

**Architecture:** Extend `AuthProvider` with `emailConfirmed` + `resendConfirmationEmail`. Add a `Screen`-level banner and a `useRequireEmailConfirmed` guard hook for blocking unconfirmed actions. Handle Supabase deep links (confirm/reset) via `expo-linking` in `RootNavigator` using a `navigationRef`.

**Tech Stack:** React Native / Expo, Supabase JS SDK v2, TanStack Query, expo-linking (already bundled with Expo), React Navigation v6

---

## File Map

| Action | File |
|---|---|
| Modify | `app.json` |
| Modify | `App.tsx` |
| Modify | `src/core/auth/AuthProvider.tsx` |
| Modify | `src/core/auth/useSignUp.ts` |
| Modify | `src/core/auth/index.ts` |
| Modify | `src/core/navigation/types.ts` |
| Modify | `src/core/navigation/index.ts` |
| Modify | `src/core/navigation/RootNavigator.tsx` |
| Modify | `src/shared/components/Screen.tsx` |
| Modify | `src/features/onboarding/LoginScreen.tsx` |
| Modify | `src/features/client/ClientHomeScreen.tsx` |
| Modify | `src/features/worker/WorkerHomeScreen.tsx` |
| Create | `src/core/auth/useRequireEmailConfirmed.ts` |
| Create | `src/core/navigation/navigationRef.ts` |
| Create | `src/shared/components/EmailConfirmationBanner.tsx` |
| Create | `src/features/onboarding/ForgotPasswordScreen.tsx` |
| Create | `src/features/onboarding/ResetPasswordScreen.tsx` |

---

## Task 1: Add deep link scheme to app.json

**Files:**
- Modify: `app.json`

- [ ] **Step 1: Add scheme**

Open `app.json` and add `"scheme": "walyconnect"` as a top-level key inside `"expo"`:

```json
{
  "expo": {
    "name": "WalyConnect",
    "slug": "walyconnect-mobile",
    "scheme": "walyconnect",
    "version": "1.0.0",
    ...
  }
}
```

- [ ] **Step 2: Verify**

```bash
npm run check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add app.json
git commit -m "feat: add walyconnect:// deep link scheme"
```

---

## Task 2: Extend AuthProvider with emailConfirmed and resendConfirmationEmail

**Files:**
- Modify: `src/core/auth/AuthProvider.tsx`

- [ ] **Step 1: Replace the file content**

```tsx
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import type { AccountType } from "@/shared/types/database";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type DemoRole = "client" | "worker" | null;

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  accountType: AccountType | null;
  demoRole: DemoRole;
  emailConfirmed: boolean;
  setDemoRole: (role: DemoRole) => void;
  signOut: () => Promise<void>;
  resendConfirmationEmail: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: true,
  accountType: null,
  demoRole: null,
  emailConfirmed: false,
  setDemoRole: () => {},
  signOut: async () => {},
  resendConfirmationEmail: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoRole, setDemoRole] = useState<DemoRole>(null);
  const [accountType, setAccountType] = useState<AccountType | null>(null);

  useEffect(() => {
    if (!session?.user || !hasSupabaseConfig || !supabase) {
      setAccountType(null);
      return;
    }
    supabase
      .from("profiles")
      .select("account_type")
      .eq("user_id", session.user.id)
      .single()
      .then(({ data }) => {
        setAccountType((data?.account_type as AccountType) ?? null);
      });
  }, [session]);

  useEffect(() => {
    if (!hasSupabaseConfig || !supabase) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      accountType,
      demoRole,
      emailConfirmed: Boolean(session?.user.email_confirmed_at),
      setDemoRole,
      signOut: async () => {
        setDemoRole(null);
        setAccountType(null);
        if (hasSupabaseConfig && supabase) await supabase.auth.signOut();
        setSession(null);
      },
      resendConfirmationEmail: async () => {
        if (!hasSupabaseConfig || !supabase || !session?.user.email) return;
        await supabase.auth.resend({ type: "signup", email: session.user.email });
      },
    }),
    [accountType, demoRole, loading, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
```

- [ ] **Step 2: Verify**

```bash
npm run check
```

Expected: no errors. `emailConfirmed` and `resendConfirmationEmail` are typed on the context.

- [ ] **Step 3: Commit**

```bash
git add src/core/auth/AuthProvider.tsx
git commit -m "feat(auth): add emailConfirmed and resendConfirmationEmail to AuthProvider"
```

---

## Task 3: Update useSignUp — worker_profiles init + confirmation email

**Files:**
- Modify: `src/core/auth/useSignUp.ts`

- [ ] **Step 1: Replace the file content**

```ts
import { useMutation } from "@tanstack/react-query";
import type { AccountType } from "@/shared/types/database";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type SignUpInput = {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  accountType: AccountType;
  specialty?: string;
};

export function useSignUp() {
  return useMutation({
    mutationFn: async ({ email, password, fullName, phone, accountType, specialty }: SignUpInput) => {
      if (!hasSupabaseConfig || !supabase) throw new Error("Inscription non disponible en mode démo.");

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, phone, account_type: accountType, specialty },
        },
      });
      if (error) throw error;
      if (!data.user) throw new Error("Erreur lors de la création du compte.");

      // Safety net: ensure confirmation email is sent even when Supabase "Confirm email" gate is OFF
      await supabase.auth.resend({ type: "signup", email }).catch(() => {});

      if (accountType === "worker") {
        const { error: wpError } = await supabase.from("worker_profiles").insert({
          user_id: data.user.id,
          headline: specialty ?? null,
          is_available: false,
          verification_status: "pending",
        });
        // Don't fail signup if this insert fails — user already exists in auth.users.
        // WorkerHomeScreen will retry lazily if the row is missing.
        if (wpError) console.warn("[useSignUp] worker_profiles insert failed:", wpError.message);
      }

      return data.user;
    },
  });
}
```

- [ ] **Step 2: Verify**

```bash
npm run check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/core/auth/useSignUp.ts
git commit -m "feat(auth): init worker_profiles on signup and send confirmation email"
```

---

## Task 4: Create useRequireEmailConfirmed hook

**Files:**
- Create: `src/core/auth/useRequireEmailConfirmed.ts`
- Modify: `src/core/auth/index.ts`

- [ ] **Step 1: Create the hook**

```ts
import { Alert } from "react-native";
import { useAuth } from "./AuthProvider";

export function useRequireEmailConfirmed() {
  const { emailConfirmed, resendConfirmationEmail } = useAuth();

  return (action: () => void): void => {
    if (emailConfirmed) {
      action();
      return;
    }
    Alert.alert(
      "Email non confirmé",
      "Confirmez votre adresse email pour effectuer cette action.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Renvoyer l'email",
          onPress: () => {
            resendConfirmationEmail().catch(() => {});
          },
        },
      ]
    );
  };
}
```

- [ ] **Step 2: Export from index.ts**

Replace `src/core/auth/index.ts`:

```ts
export { AuthProvider, useAuth } from "./AuthProvider";
export { useSignIn } from "./useSignIn";
export { useSignUp } from "./useSignUp";
export { useRequireEmailConfirmed } from "./useRequireEmailConfirmed";
```

- [ ] **Step 3: Verify**

```bash
npm run check
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/core/auth/useRequireEmailConfirmed.ts src/core/auth/index.ts
git commit -m "feat(auth): add useRequireEmailConfirmed guard hook"
```

---

## Task 5: Add EmailConfirmationBanner + Screen banner slot

**Files:**
- Modify: `src/shared/components/Screen.tsx`
- Create: `src/shared/components/EmailConfirmationBanner.tsx`

- [ ] **Step 1: Add `banner` prop to Screen**

Replace `src/shared/components/Screen.tsx`:

```tsx
import type { ReactNode } from "react";
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";
import { colors } from "@/shared/theme/colors";
import { floatingTabBottom, floatingTabHeight, spacing } from "@/shared/theme/spacing";

const FLOATING_CLEARANCE = floatingTabHeight + floatingTabBottom + spacing.xl;

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Add bottom clearance so content is not hidden behind the floating tab bar */
  floatingTabBar?: boolean;
  /** Animated.event from useTabBarScrollHandler() — drives tab bar hide on scroll */
  onScroll?: (event: unknown) => void;
  /** Full-width element rendered above the scroll area, inside SafeAreaView */
  banner?: ReactNode;
};

export function Screen({
  children,
  scroll = true,
  padded = true,
  style,
  contentStyle,
  floatingTabBar,
  onScroll,
  banner,
}: ScreenProps) {
  const content = (
    <View style={[padded && styles.padded, contentStyle]}>{children}</View>
  );

  return (
    <ErrorBoundary>
      <SafeAreaView style={[styles.safeArea, style]} edges={["top", "left", "right"]}>
        {banner}
        {scroll ? (
          <Animated.ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              floatingTabBar && styles.floatingClearance,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            {content}
          </Animated.ScrollView>
        ) : (
          content
        )}
      </SafeAreaView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: spacing.huge,
  },
  floatingClearance: {
    paddingBottom: FLOATING_CLEARANCE,
  },
  padded: {
    padding: spacing.xl,
  },
});
```

- [ ] **Step 2: Create EmailConfirmationBanner**

```tsx
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/core/auth/AuthProvider";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

export function EmailConfirmationBanner() {
  const { emailConfirmed, user, resendConfirmationEmail } = useAuth();

  if (emailConfirmed || !user) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.text} numberOfLines={1}>
        {"Confirmez "}
        <Text style={styles.email}>{user.email}</Text>
      </Text>
      <Pressable
        onPress={() => resendConfirmationEmail().catch(() => {})}
        hitSlop={8}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Text style={styles.link}>Renvoyer →</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.warningSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.warning,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  text: { ...typography.caption, color: colors.warningText, flex: 1 },
  email: { fontWeight: "600" },
  link: { ...typography.captionStrong, color: colors.warning },
});
```

- [ ] **Step 3: Verify**

```bash
npm run check
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/shared/components/Screen.tsx src/shared/components/EmailConfirmationBanner.tsx
git commit -m "feat(auth): add EmailConfirmationBanner and Screen banner slot"
```

---

## Task 6: Create ForgotPasswordScreen

**Files:**
- Create: `src/features/onboarding/ForgotPasswordScreen.tsx`

- [ ] **Step 1: Create the screen**

```tsx
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function ForgotPasswordScreen() {
  const navigation = useNavigation<Nav>();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async () => {
    setError(null);
    if (!email.trim()) {
      setError("Veuillez entrer votre adresse email.");
      return;
    }
    if (!hasSupabaseConfig || !supabase) {
      setError("Non disponible en mode démo.");
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: "walyconnect://auth/reset",
    });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSent(true);
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Image
        source={require("../../../assets/logos/walyConnect_logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />

      {sent ? (
        <>
          <Text style={styles.title}>Vérifiez votre boîte</Text>
          <Text style={styles.subtitle}>
            {"Un lien de réinitialisation a été envoyé à "}
            <Text style={styles.emailText}>{email.trim()}</Text>
            {". Cliquez dessus pour choisir un nouveau mot de passe."}
          </Text>
          <AppButton
            label="Renvoyer l'email"
            variant="outline"
            onPress={handleSend}
            loading={loading}
            style={styles.cta}
          />
        </>
      ) : (
        <>
          <Text style={styles.title}>Mot de passe oublié</Text>
          <Text style={styles.subtitle}>
            {"Entrez votre email, nous vous enverrons un lien de réinitialisation."}
          </Text>
          <View style={styles.form}>
            <Input
              label="Email"
              leftIcon="mail-outline"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
          </View>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <AppButton
            label="Envoyer le lien"
            onPress={handleSend}
            loading={loading}
            style={styles.cta}
          />
        </>
      )}

      <Pressable onPress={() => navigation.navigate("Login")} hitSlop={8}>
        <Text style={styles.footerLink}>{"← Retour à la connexion"}</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxl },
  backText: { ...typography.body, color: colors.primary },
  logo: { width: 140, height: 32, marginBottom: spacing.xxl },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  emailText: { fontWeight: "600", color: colors.text },
  form: { marginBottom: spacing.xl },
  errorText: { ...typography.caption, color: colors.danger, textAlign: "center", marginBottom: spacing.md },
  cta: { marginBottom: spacing.xl },
  footerLink: { ...typography.bodyMedium, color: colors.primary, textAlign: "center" },
});
```

- [ ] **Step 2: Verify**

```bash
npm run check
```

Expected: no errors. `ForgotPasswordScreen` only calls `navigation.navigate("Login")` which is already in `AuthStackParamList`. The screen itself doesn't reference `ForgotPassword`.

- [ ] **Step 3: Commit**

```bash
git add src/features/onboarding/ForgotPasswordScreen.tsx
git commit -m "feat(auth): add ForgotPasswordScreen"
```

---

## Task 7: Create ResetPasswordScreen

**Files:**
- Create: `src/features/onboarding/ResetPasswordScreen.tsx`

- [ ] **Step 1: Create the screen**

```tsx
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import type { RootStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function ResetPasswordScreen() {
  const navigation = useNavigation<Nav>();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReset = async () => {
    setError(null);
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirm) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    if (!hasSupabaseConfig || !supabase) return;
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    navigation.goBack();
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Image
        source={require("../../../assets/logos/walyConnect_logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />

      <Text style={styles.title}>Nouveau mot de passe</Text>
      <Text style={styles.subtitle}>{"Choisissez un mot de passe sécurisé pour votre compte."}</Text>

      <View style={styles.form}>
        <Input
          label="Nouveau mot de passe"
          leftIcon="lock-closed-outline"
          secureToggle
          value={password}
          onChangeText={setPassword}
          textContentType="newPassword"
        />
        <Input
          label="Confirmer le mot de passe"
          leftIcon="lock-closed-outline"
          secureToggle
          value={confirm}
          onChangeText={setConfirm}
          textContentType="newPassword"
          error={error ?? undefined}
        />
      </View>

      <AppButton
        label="Enregistrer"
        onPress={handleReset}
        loading={loading}
        style={styles.cta}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.xxxl },
  logo: { width: 140, height: 32, marginBottom: spacing.xxl },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  cta: { marginBottom: spacing.xl },
});
```

- [ ] **Step 2: Verify**

```bash
npm run check
```

Expected: no errors. `ResetPasswordScreen` only calls `navigation.goBack()` which is valid on any navigation prop. `ResetPassword` route gets added to `RootStackParamList` in Task 8.

- [ ] **Step 3: Commit**

```bash
git add src/features/onboarding/ResetPasswordScreen.tsx
git commit -m "feat(auth): add ResetPasswordScreen"
```

---

## Task 8: Wire navigation — types, navigationRef, App.tsx, RootNavigator

**Files:**
- Create: `src/core/navigation/navigationRef.ts`
- Modify: `src/core/navigation/types.ts`
- Modify: `src/core/navigation/index.ts`
- Modify: `App.tsx`
- Modify: `src/core/navigation/RootNavigator.tsx`

- [ ] **Step 1: Create navigationRef.ts**

```ts
import { createNavigationContainerRef } from "@react-navigation/native";
import type { RootStackParamList } from "./types";

export const navigationRef = createNavigationContainerRef<RootStackParamList>();
```

- [ ] **Step 2: Update types.ts**

Replace `src/core/navigation/types.ts`:

```ts
export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  SignupRole: undefined;
  SignupClient: { role: "client" };
  SignupWorker: { role: "worker" };
  ForgotPassword: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  ClientTabs: undefined;
  WorkerTabs: undefined;
  RequestDetails: { categoryId?: string; workerId?: string } | undefined;
  MissionTracking: { source?: "client" | "worker" } | undefined;
  MissionChat: { source?: "client" | "worker"; requestId?: string } | undefined;
  WorkerProfile: undefined;
  ResetPassword: undefined;
};

export type ClientTabParamList = {
  ClientHome: undefined;
  ClientMissions: undefined;
  ClientProfile: undefined;
};

export type WorkerTabParamList = {
  WorkerHome: undefined;
  WorkerWallet: undefined;
  WorkerProfileHome: undefined;
  WorkerAccount: undefined;
};
```

- [ ] **Step 3: Update navigation/index.ts**

```ts
export { RootNavigator } from "./RootNavigator";
export { TabBarProvider, useTabBar, useTabBarScrollHandler } from "./TabBarContext";
export { navigationRef } from "./navigationRef";
export type { RootStackParamList, ClientTabParamList, WorkerTabParamList } from "./types";
```

- [ ] **Step 4: Update App.tsx to pass ref to NavigationContainer**

Replace `App.tsx`:

```tsx
import { NavigationContainer } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { AppProviders } from "@/core/providers/AppProviders";
import { RootNavigator } from "@/core/navigation";
import { navigationRef } from "@/core/navigation/navigationRef";
import { colors } from "@/shared/theme/colors";

export default function App() {
  return (
    <AppProviders>
      <NavigationContainer ref={navigationRef}>
        <StatusBar style="dark" backgroundColor={colors.background} />
        <RootNavigator />
      </NavigationContainer>
    </AppProviders>
  );
}
```

- [ ] **Step 5: Replace RootNavigator.tsx**

```tsx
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
        // Token hash flow: fragment contains access_token & refresh_token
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

    // App opened via deep link (cold start)
    Linking.getInitialURL().then((url) => {
      if (url) handleUrl(url);
    });

    // App already running when deep link arrives
    const sub = Linking.addEventListener("url", ({ url }) => {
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
```

- [ ] **Step 6: Verify**

```bash
npm run check
```

Expected: no errors. All type errors from Tasks 6 and 7 resolve here.

- [ ] **Step 7: Commit**

```bash
git add src/core/navigation/navigationRef.ts src/core/navigation/types.ts src/core/navigation/index.ts App.tsx src/core/navigation/RootNavigator.tsx
git commit -m "feat(auth): wire ForgotPassword + ResetPassword screens and deep link handler"
```

---

## Task 9: Add "Mot de passe oublié ?" link to LoginScreen

**Files:**
- Modify: `src/features/onboarding/LoginScreen.tsx`

- [ ] **Step 1: Add the link**

In `LoginScreen.tsx`, after the `AppButton` (Se connecter) and before the `<View style={styles.footer}>`, insert:

```tsx
<Pressable
  onPress={() => navigation.navigate("ForgotPassword")}
  hitSlop={8}
  style={styles.forgotLink}
>
  <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
</Pressable>
```

Add to styles:

```ts
forgotLink: { alignItems: "flex-end", marginBottom: spacing.xl },
forgotText: { ...typography.caption, color: colors.primary },
```

The result around the CTA area should look like:

```tsx
<AppButton
  label="Se connecter"
  onPress={handleLogin}
  loading={isPending}
  style={styles.cta}
/>

<Pressable
  onPress={() => navigation.navigate("ForgotPassword")}
  hitSlop={8}
  style={styles.forgotLink}
>
  <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
</Pressable>

<View style={styles.footer}>
  <Text style={styles.footerText}>{"Pas encore de compte ? "}</Text>
  <Pressable onPress={() => navigation.navigate("SignupRole")} hitSlop={8}>
    <Text style={styles.footerLink}>{"S'inscrire"}</Text>
  </Pressable>
</View>
```

- [ ] **Step 2: Verify**

```bash
npm run check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/features/onboarding/LoginScreen.tsx
git commit -m "feat(auth): add forgot password link to LoginScreen"
```

---

## Task 10: Add banner and email guard to ClientHomeScreen

**Files:**
- Modify: `src/features/client/ClientHomeScreen.tsx`

- [ ] **Step 1: Add imports**

Add these two imports to the existing import block:

```tsx
import { useRequireEmailConfirmed } from "@/core/auth";
import { EmailConfirmationBanner } from "@/shared/components/EmailConfirmationBanner";
```

- [ ] **Step 2: Add the guard hook inside the component**

Inside `ClientHomeScreen()`, after the existing hooks:

```tsx
const requireEmailConfirmed = useRequireEmailConfirmed();
```

- [ ] **Step 3: Guard the "Réserver" button and category card presses**

Wrap both `onPress` handlers that navigate to `RequestDetails`:

Category card (line ~74):
```tsx
onPress={() =>
  requireEmailConfirmed(() =>
    navigation.navigate("RequestDetails", { categoryId: cat.id })
  )
}
```

Worker card "Réserver" button (line ~131):
```tsx
onPress={() =>
  requireEmailConfirmed(() =>
    navigation.navigate("RequestDetails", { workerId: worker.id })
  )
}
```

- [ ] **Step 4: Add the banner to Screen**

Change the opening `<Screen` tag:

```tsx
<Screen
  contentStyle={styles.screen}
  floatingTabBar
  onScroll={onScroll}
  banner={<EmailConfirmationBanner />}
>
```

- [ ] **Step 5: Verify**

```bash
npm run check
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/features/client/ClientHomeScreen.tsx
git commit -m "feat(auth): add email confirmation banner and guard to ClientHomeScreen"
```

---

## Task 11: Add banner and email guard to WorkerHomeScreen

**Files:**
- Modify: `src/features/worker/WorkerHomeScreen.tsx`

- [ ] **Step 1: Add imports**

Add to the existing import block:

```tsx
import { useRequireEmailConfirmed } from "@/core/auth";
import { EmailConfirmationBanner } from "@/shared/components/EmailConfirmationBanner";
```

- [ ] **Step 2: Add the guard hook inside the component**

Inside `WorkerHomeScreen()`, after the existing hooks:

```tsx
const requireEmailConfirmed = useRequireEmailConfirmed();
```

- [ ] **Step 3: Guard the availability Switch**

The current Switch (line ~50):
```tsx
<Switch
  value={isAvailable}
  onValueChange={(v) => toggle.mutate(v)}
  trackColor={{ false: colors.borderStrong, true: colors.success }}
  thumbColor={colors.white}
/>
```

Replace `onValueChange`:
```tsx
<Switch
  value={isAvailable}
  onValueChange={(v) => requireEmailConfirmed(() => toggle.mutate(v))}
  trackColor={{ false: colors.borderStrong, true: colors.success }}
  thumbColor={colors.white}
/>
```

- [ ] **Step 4: Add banner to Screen**

Change the opening `<Screen` tag:

```tsx
<Screen
  contentStyle={styles.screen}
  floatingTabBar
  onScroll={onScroll}
  banner={<EmailConfirmationBanner />}
>
```

- [ ] **Step 5: Final verification**

```bash
npm run check
```

Expected: no errors across the entire codebase.

- [ ] **Step 6: Commit**

```bash
git add src/features/worker/WorkerHomeScreen.tsx
git commit -m "feat(auth): add email confirmation banner and guard to WorkerHomeScreen"
```

---

## Supabase Dashboard Configuration (manual steps, not code)

After deploying:

1. **Auth → Email Auth**: ensure "Confirm email" is **OFF** (users log in immediately; Supabase still sends the confirmation email which the app tracks via `email_confirmed_at`).
2. **Auth → URL Configuration → Redirect URLs**: add `walyconnect://` (or `walyconnect://**`).
3. **Auth → Email Templates → Confirmation**: verify the link points to `walyconnect://auth/confirm`.
4. **Auth → Email Templates → Reset password**: verify the link points to `walyconnect://auth/reset`.
