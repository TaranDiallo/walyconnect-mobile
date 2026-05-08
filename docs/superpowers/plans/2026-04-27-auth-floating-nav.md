# Auth + Floating Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add real authentication screens (login + role-based signup for client and worker), harmonize icons/colors across the app, and replace the standard tab bar with a floating rounded pill that auto-hides on scroll.

**Architecture:** Auth screens live in a nested `AuthStack` navigator (Welcome → Login → SignupRole → SignupClient/SignupWorker). The floating tab bar is a custom `FloatingTabBar` component using `tabBar` render prop; visibility is driven by a `TabBarContext` that holds an `Animated.Value` (scrollY) — screens attach their `onScroll` to this value. Constants for tab bar sizing live in `shared/theme/spacing.ts` to avoid a shared→core import violation. Sign-in/up are `useMutation` hooks in `src/core/auth/`; when Supabase is not configured they short-circuit and `WelcomeScreen` falls back to demo role buttons.

**Tech Stack:** Expo ~55, React Native 0.83, TypeScript strict, React Navigation v7 (native-stack + bottom-tabs), Supabase JS v2, TanStack Query v5, Ionicons, `Animated` from react-native.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/shared/theme/spacing.ts` | Modify | Add `floatingTabHeight`, `floatingTabBottom` constants |
| `src/shared/theme/colors.ts` | Modify | Add `rating: "#f59e0b"` token |
| `src/shared/components/Input.tsx` | Modify | Add `leftIcon?` and `secureToggle?` props |
| `src/shared/components/Screen.tsx` | Modify | Add `floatingTabBar?` and `onScroll?` props |
| `src/core/auth/useSignIn.ts` | Create | `useMutation` wrapping `signInWithPassword` |
| `src/core/auth/useSignUp.ts` | Create | `useMutation` wrapping `signUp` + profiles upsert |
| `src/core/auth/index.ts` | Modify | Re-export new hooks |
| `src/core/navigation/types.ts` | Modify | Add `AuthStackParamList` |
| `src/core/navigation/tabIcon.tsx` | Create | `tabIcon(active, inactive)` helper with focus state |
| `src/core/navigation/TabBarContext.tsx` | Create | `Animated.Value` scroll context + `useTabBarScrollHandler` |
| `src/core/navigation/FloatingTabBar.tsx` | Create | Custom floating rounded tab bar component |
| `src/core/navigation/RootNavigator.tsx` | Modify | Wire `AuthNavigator`, `FloatingTabBar`, harmonized tab icons |
| `src/core/navigation/index.ts` | Modify | Export `TabBarProvider`, `useTabBarScrollHandler` |
| `src/core/providers/AppProviders.tsx` | Modify | Wrap with `TabBarProvider` |
| `src/features/onboarding/WelcomeScreen.tsx` | Modify | Replace role cards with CTA buttons + demo fallback |
| `src/features/onboarding/LoginScreen.tsx` | Create | Email + password form with error handling |
| `src/features/onboarding/SignupRoleScreen.tsx` | Create | Role picker leading to client or worker form |
| `src/features/onboarding/SignupClientScreen.tsx` | Create | Client registration form (name, phone, email, password) |
| `src/features/onboarding/SignupWorkerScreen.tsx` | Create | Worker registration form (+ specialty field) |
| `src/features/client/ClientHomeScreen.tsx` | Modify | Add scroll handler + `floatingTabBar` prop |
| `src/features/worker/WorkerHomeScreen.tsx` | Modify | Add scroll handler + `floatingTabBar` prop |
| `src/features/client/MissionTrackingScreen.tsx` | Modify | Add `floatingTabBar` prop |
| `src/features/profile/ProfileScreen.tsx` | Modify | Add `floatingTabBar` prop |
| `src/features/worker/WorkerWalletScreen.tsx` | Modify | Add `floatingTabBar` prop |
| `src/features/worker/WorkerProfileScreen.tsx` | Modify | Add `floatingTabBar` prop |

---

### Task 1: Theme + Input enhancements

**Files:**
- Modify: `src/shared/theme/colors.ts`
- Modify: `src/shared/theme/spacing.ts`
- Modify: `src/shared/components/Input.tsx`
- Modify: `src/features/client/ClientHomeScreen.tsx`

- [ ] **Step 1: Add `rating` color token and floating tab constants**

In `src/shared/theme/colors.ts`, add `rating` inside the `// Utilities` block (after `transparent`):

```typescript
  rating: "#f59e0b",
```

In `src/shared/theme/spacing.ts`, add two new exports after the `radii` object:

```typescript
export const floatingTabHeight = 62;
export const floatingTabBottom = 16;
```

- [ ] **Step 2: Fix hardcoded color in ClientHomeScreen**

In `src/features/client/ClientHomeScreen.tsx`, find line:
```tsx
<Ionicons name="star" size={12} color="#f59e0b" />
```
Replace with:
```tsx
<Ionicons name="star" size={12} color={colors.rating} />
```
`colors` is already imported in that file.

- [ ] **Step 3: Extend Input with leftIcon and secureToggle**

Replace the full content of `src/shared/components/Input.tsx`:

```typescript
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type InputProps = TextInputProps & {
  label?: string;
  error?: string;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  secureToggle?: boolean;
};

export function Input({ label, error, style, leftIcon, secureToggle, secureTextEntry, ...props }: InputProps) {
  const [hidden, setHidden] = useState(secureTextEntry ?? secureToggle ?? false);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.row, error ? styles.rowError : null]}>
        {leftIcon ? (
          <Ionicons name={leftIcon} size={18} color={colors.textTertiary} style={styles.leftIcon} />
        ) : null}
        <TextInput
          {...props}
          secureTextEntry={hidden}
          style={[
            styles.input,
            leftIcon ? styles.inputWithLeft : null,
            secureToggle ? styles.inputWithRight : null,
            style,
          ]}
          placeholderTextColor={colors.textTertiary}
        />
        {secureToggle ? (
          <Pressable onPress={() => setHidden((h) => !h)} style={styles.eyeButton} hitSlop={8}>
            <Ionicons
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={18}
              color={colors.textTertiary}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  label: { ...typography.label, color: colors.text },
  row: {
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
  },
  rowError: { borderColor: colors.danger },
  leftIcon: { paddingLeft: spacing.lg },
  input: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    ...typography.body,
    color: colors.text,
  },
  inputWithLeft: { paddingLeft: spacing.sm },
  inputWithRight: { paddingRight: 44 },
  eyeButton: {
    position: "absolute",
    right: spacing.lg,
    height: "100%",
    justifyContent: "center",
  },
  error: { ...typography.caption, color: colors.danger },
});
```

- [ ] **Step 4: Verify**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
rtk git add src/shared/theme/colors.ts src/shared/theme/spacing.ts src/shared/components/Input.tsx src/features/client/ClientHomeScreen.tsx
rtk git commit -m "feat: add rating color token, floating tab constants, enhance Input with leftIcon and secureToggle"
```

---

### Task 2: Auth mutation hooks

**Files:**
- Create: `src/core/auth/useSignIn.ts`
- Create: `src/core/auth/useSignUp.ts`
- Modify: `src/core/auth/index.ts`

- [ ] **Step 1: Create useSignIn**

Create `src/core/auth/useSignIn.ts`:

```typescript
import { useMutation } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type SignInInput = { email: string; password: string };

export function useSignIn() {
  return useMutation({
    mutationFn: async ({ email, password }: SignInInput) => {
      if (!hasSupabaseConfig || !supabase) return null;
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
  });
}
```

- [ ] **Step 2: Create useSignUp**

Create `src/core/auth/useSignUp.ts`:

```typescript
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
      if (!hasSupabaseConfig || !supabase) return null;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName, specialty } },
      });
      if (error) throw error;
      if (data.user) {
        const { error: profileError } = await supabase.from("profiles").upsert({
          user_id: data.user.id,
          full_name: fullName,
          phone,
          account_type: accountType,
        });
        if (profileError) throw profileError;
      }
      return data.user;
    },
  });
}
```

- [ ] **Step 3: Update auth index**

Replace `src/core/auth/index.ts`:

```typescript
export { AuthProvider, useAuth } from "./AuthProvider";
export { useSignIn } from "./useSignIn";
export { useSignUp } from "./useSignUp";
```

- [ ] **Step 4: Verify**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
rtk git add src/core/auth/useSignIn.ts src/core/auth/useSignUp.ts src/core/auth/index.ts
rtk git commit -m "feat: add useSignIn and useSignUp mutation hooks with Supabase integration"
```

---

### Task 3: Navigation types — AuthStackParamList

**Files:**
- Modify: `src/core/navigation/types.ts`

- [ ] **Step 1: Add AuthStackParamList and update RootStackParamList**

Replace the full content of `src/core/navigation/types.ts`:

```typescript
export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  SignupRole: undefined;
  SignupClient: { role: "client" };
  SignupWorker: { role: "worker" };
};

export type RootStackParamList = {
  Auth: undefined;
  ClientTabs: undefined;
  WorkerTabs: undefined;
  RequestDetails: { categoryId?: string; workerId?: string } | undefined;
  MissionTracking: { source?: "client" | "worker" } | undefined;
  MissionChat: { source?: "client" | "worker"; requestId?: string } | undefined;
  WorkerProfile: undefined;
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

- [ ] **Step 2: Verify**

Run: `npm run typecheck`
Expected: Type errors will appear in `RootNavigator.tsx` because `Welcome` was removed from `RootStackParamList`. These will be resolved in Task 10. For now just confirm there are no syntax errors in the types file itself.

- [ ] **Step 3: Commit**

```bash
rtk git add src/core/navigation/types.ts
rtk git commit -m "feat: add AuthStackParamList for login and signup navigation"
```

---

### Task 4: WelcomeScreen — pure landing page with auth CTAs

**Files:**
- Modify: `src/features/onboarding/WelcomeScreen.tsx`

WelcomeScreen becomes a pure landing page. When Supabase is configured: "Se connecter" + "Créer un compte" buttons. When not configured (demo mode): role picker buttons instead.

- [ ] **Step 1: Rewrite WelcomeScreen**

Replace the full content of `src/features/onboarding/WelcomeScreen.tsx`:

```typescript
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Image, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/core/auth";
import type { AuthStackParamList } from "@/core/navigation/types";
import { hasSupabaseConfig } from "@/core/supabase/client";
import { AppButton } from "@/shared/components/AppButton";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function WelcomeScreen() {
  const navigation = useNavigation<Nav>();
  const { setDemoRole } = useAuth();

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <View style={styles.brandRow}>
        <Image
          source={require("../../../assets/logos/walyConnect_logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      <View style={styles.hero}>
        <Text style={styles.heroTitle}>{"Services à domicile,\nsans friction."}</Text>
        <Text style={styles.heroSub}>
          {"Trouvez un artisan disponible près de vous, suivez son arrivée, validez quand c'est fait."}
        </Text>
      </View>

      <View style={styles.actions}>
        {hasSupabaseConfig ? (
          <>
            <AppButton label="Se connecter" onPress={() => navigation.navigate("Login")} />
            <AppButton
              label={"Créer un compte"}
              variant="outline"
              onPress={() => navigation.navigate("SignupRole")}
            />
          </>
        ) : (
          <>
            <Text style={styles.demoNote}>Mode démo — choisissez un rôle</Text>
            <AppButton label="Entrer comme client" onPress={() => setDemoRole("client")} />
            <AppButton
              label="Entrer comme artisan"
              variant="outline"
              onPress={() => setDemoRole("worker")}
            />
          </>
        )}
      </View>

      <Text style={styles.legal}>
        {"En continuant, vous acceptez les conditions d'utilisation."}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: spacing.xxl,
    justifyContent: "space-between",
  },
  brandRow: { marginBottom: spacing.huge },
  logo: { width: 176, height: 40 },
  hero: { flex: 1, justifyContent: "center", paddingBottom: spacing.xxxl },
  heroTitle: {
    ...typography.display,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  heroSub: {
    ...typography.bodyLarge,
    color: colors.textSecondary,
    lineHeight: 26,
  },
  actions: { gap: spacing.md, marginBottom: spacing.xl },
  demoNote: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: "center",
    marginBottom: spacing.xs,
  },
  legal: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
});
```

- [ ] **Step 2: Verify**

Run: `npm run typecheck`
Expected: Error about `AuthStackParamList` not being registered in navigation context — this is expected and will be resolved in Task 10. No syntax errors.

- [ ] **Step 3: Commit**

```bash
rtk git add src/features/onboarding/WelcomeScreen.tsx
rtk git commit -m "feat: WelcomeScreen — auth CTAs (Se connecter / Créer un compte) + demo mode fallback"
```

---

### Task 5: LoginScreen

**Files:**
- Create: `src/features/onboarding/LoginScreen.tsx`

- [ ] **Step 1: Create LoginScreen**

Create `src/features/onboarding/LoginScreen.tsx`:

```typescript
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSignIn } from "@/core/auth";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function LoginScreen() {
  const navigation = useNavigation<Nav>();
  const { mutateAsync: signIn, isPending } = useSignIn();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Veuillez remplir tous les champs.");
      return;
    }
    try {
      await signIn({ email: email.trim(), password });
      // AuthProvider onAuthStateChange updates session → RootNavigator shows app
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Identifiants incorrects. Veuillez réessayer."
      );
    }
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

      <Text style={styles.title}>Bon retour</Text>
      <Text style={styles.subtitle}>{"Connectez-vous à votre compte WalyConnect."}</Text>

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
        <Input
          label="Mot de passe"
          leftIcon="lock-closed-outline"
          secureToggle
          value={password}
          onChangeText={setPassword}
          textContentType="password"
          error={error ?? undefined}
        />
      </View>

      <AppButton
        label="Se connecter"
        onPress={handleLogin}
        loading={isPending}
        style={styles.cta}
      />

      <View style={styles.footer}>
        <Text style={styles.footerText}>{"Pas encore de compte ? "}</Text>
        <Pressable onPress={() => navigation.navigate("SignupRole")} hitSlop={8}>
          <Text style={styles.footerLink}>{"S'inscrire"}</Text>
        </Pressable>
      </View>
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
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  cta: { marginBottom: spacing.xl },
  footer: { flexDirection: "row", justifyContent: "center" },
  footerText: { ...typography.body, color: colors.textSecondary },
  footerLink: { ...typography.bodyMedium, color: colors.primary },
});
```

- [ ] **Step 2: Verify**

Run: `npm run typecheck`
Expected: No syntax errors. Navigation type errors expected until Task 10.

- [ ] **Step 3: Commit**

```bash
rtk git add src/features/onboarding/LoginScreen.tsx
rtk git commit -m "feat: add LoginScreen with email/password form and error handling"
```

---

### Task 6: SignupRoleScreen

**Files:**
- Create: `src/features/onboarding/SignupRoleScreen.tsx`

- [ ] **Step 1: Create SignupRoleScreen**

Create `src/features/onboarding/SignupRoleScreen.tsx`:

```typescript
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AuthStackParamList } from "@/core/navigation/types";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { shadows } from "@/shared/theme/shadows";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function SignupRoleScreen() {
  const navigation = useNavigation<Nav>();

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Text style={styles.title}>{"Je suis…"}</Text>
      <Text style={styles.subtitle}>
        {"Choisissez votre profil pour personnaliser l'expérience."}
      </Text>

      <View style={styles.cards}>
        <RoleCard
          icon="search-outline"
          title="Client"
          description={"Je cherche un artisan\npour effectuer un service."}
          onPress={() => navigation.navigate("SignupClient", { role: "client" })}
          accent
        />
        <RoleCard
          icon="construct-outline"
          title="Artisan"
          description={"Je propose mes services\net reçois des demandes."}
          onPress={() => navigation.navigate("SignupWorker", { role: "worker" })}
        />
      </View>
    </Screen>
  );
}

type RoleCardProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  onPress: () => void;
  accent?: boolean;
};

function RoleCard({ icon, title, description, onPress, accent }: RoleCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        accent && styles.cardAccent,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
    >
      <View style={[styles.iconBox, accent && styles.iconBoxAccent]}>
        <Ionicons name={icon} size={28} color={accent ? colors.white : colors.primary} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.cardTitle, accent && styles.cardTitleAccent]}>{title}</Text>
        <Text style={[styles.cardDesc, accent && styles.cardDescAccent]}>{description}</Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={20}
        color={accent ? "rgba(255,255,255,0.7)" : colors.textTertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxxl },
  backText: { ...typography.body, color: colors.primary },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  cards: { gap: spacing.md },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  cardAccent: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    ...shadows.md,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    backgroundColor: colors.primarySubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBoxAccent: { backgroundColor: "rgba(255,255,255,0.2)" },
  copy: { flex: 1 },
  cardTitle: { ...typography.h2, color: colors.text, marginBottom: 4 },
  cardTitleAccent: { color: colors.white },
  cardDesc: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  cardDescAccent: { color: "rgba(255,255,255,0.75)" },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
});
```

- [ ] **Step 2: Commit**

```bash
rtk git add src/features/onboarding/SignupRoleScreen.tsx
rtk git commit -m "feat: add SignupRoleScreen — role picker for registration"
```

---

### Task 7: SignupClientScreen

**Files:**
- Create: `src/features/onboarding/SignupClientScreen.tsx`

- [ ] **Step 1: Create SignupClientScreen**

Create `src/features/onboarding/SignupClientScreen.tsx`:

```typescript
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSignUp } from "@/core/auth";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = NativeStackScreenProps<AuthStackParamList, "SignupClient">;
type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function SignupClientScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Props["route"]>();
  const { mutateAsync: signUp, isPending } = useSignUp();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSignup = async () => {
    setError(null);
    if (!fullName.trim() || !phone.trim() || !email.trim() || !password) {
      setError("Tous les champs sont obligatoires.");
      return;
    }
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    try {
      await signUp({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        phone: phone.trim(),
        accountType: route.params.role,
      });
      // AuthProvider onAuthStateChange updates session → RootNavigator shows app
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de l'inscription.");
    }
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Text style={styles.title}>{"Créer un compte client"}</Text>
      <Text style={styles.subtitle}>
        {"Accédez à des artisans qualifiés près de chez vous."}
      </Text>

      <View style={styles.form}>
        <Input
          label="Nom complet"
          leftIcon="person-outline"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          textContentType="name"
        />
        <Input
          label="Numéro de téléphone"
          leftIcon="call-outline"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
        />
        <Input
          label="Email"
          leftIcon="mail-outline"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          textContentType="emailAddress"
        />
        <Input
          label="Mot de passe"
          leftIcon="lock-closed-outline"
          secureToggle
          value={password}
          onChangeText={setPassword}
          textContentType="newPassword"
          error={error ?? undefined}
        />
      </View>

      <AppButton
        label={"Créer mon compte"}
        onPress={handleSignup}
        loading={isPending}
        style={styles.cta}
      />

      <View style={styles.footer}>
        <Text style={styles.footerText}>{"Déjà un compte ? "}</Text>
        <Pressable onPress={() => navigation.navigate("Login")} hitSlop={8}>
          <Text style={styles.footerLink}>Se connecter</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxl },
  backText: { ...typography.body, color: colors.primary },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  cta: { marginBottom: spacing.xl },
  footer: { flexDirection: "row", justifyContent: "center" },
  footerText: { ...typography.body, color: colors.textSecondary },
  footerLink: { ...typography.bodyMedium, color: colors.primary },
});
```

- [ ] **Step 2: Commit**

```bash
rtk git add src/features/onboarding/SignupClientScreen.tsx
rtk git commit -m "feat: add SignupClientScreen with full registration form"
```

---

### Task 8: SignupWorkerScreen

**Files:**
- Create: `src/features/onboarding/SignupWorkerScreen.tsx`

- [ ] **Step 1: Create SignupWorkerScreen**

Create `src/features/onboarding/SignupWorkerScreen.tsx`:

```typescript
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSignUp } from "@/core/auth";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = NativeStackScreenProps<AuthStackParamList, "SignupWorker">;
type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function SignupWorkerScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Props["route"]>();
  const { mutateAsync: signUp, isPending } = useSignUp();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSignup = async () => {
    setError(null);
    if (!fullName.trim() || !phone.trim() || !specialty.trim() || !email.trim() || !password) {
      setError("Tous les champs sont obligatoires.");
      return;
    }
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    try {
      await signUp({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        phone: phone.trim(),
        accountType: route.params.role,
        specialty: specialty.trim(),
      });
      // AuthProvider onAuthStateChange updates session → RootNavigator shows app
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de l'inscription.");
    }
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Text style={styles.title}>{"Devenir artisan"}</Text>
      <Text style={styles.subtitle}>
        {"Rejoignez notre réseau d'artisans et recevez des demandes près de vous."}
      </Text>

      <View style={styles.form}>
        <Input
          label="Nom complet"
          leftIcon="person-outline"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          textContentType="name"
        />
        <Input
          label="Numéro de téléphone"
          leftIcon="call-outline"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
        />
        <Input
          label={"Votre spécialité"}
          leftIcon="construct-outline"
          value={specialty}
          onChangeText={setSpecialty}
          placeholder={"Ex: Plombier, Électricien, Menuisier…"}
          autoCapitalize="words"
        />
        <Input
          label="Email"
          leftIcon="mail-outline"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          textContentType="emailAddress"
        />
        <Input
          label="Mot de passe"
          leftIcon="lock-closed-outline"
          secureToggle
          value={password}
          onChangeText={setPassword}
          textContentType="newPassword"
          error={error ?? undefined}
        />
      </View>

      <AppButton
        label={"Créer mon compte"}
        onPress={handleSignup}
        loading={isPending}
        style={styles.cta}
      />

      <View style={styles.footer}>
        <Text style={styles.footerText}>{"Déjà un compte ? "}</Text>
        <Pressable onPress={() => navigation.navigate("Login")} hitSlop={8}>
          <Text style={styles.footerLink}>Se connecter</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxl },
  backText: { ...typography.body, color: colors.primary },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  form: { gap: spacing.lg, marginBottom: spacing.xl },
  cta: { marginBottom: spacing.xl },
  footer: { flexDirection: "row", justifyContent: "center" },
  footerText: { ...typography.body, color: colors.textSecondary },
  footerLink: { ...typography.bodyMedium, color: colors.primary },
});
```

- [ ] **Step 2: Commit**

```bash
rtk git add src/features/onboarding/SignupWorkerScreen.tsx
rtk git commit -m "feat: add SignupWorkerScreen with specialty field"
```

---

### Task 9: TabBarContext + FloatingTabBar

**Files:**
- Create: `src/core/navigation/tabIcon.tsx`
- Create: `src/core/navigation/TabBarContext.tsx`
- Create: `src/core/navigation/FloatingTabBar.tsx`

`FLOATING_TAB_HEIGHT` and `FLOATING_TAB_BOTTOM` are imported from `shared/theme/spacing` (not re-exported from here) to keep `shared` free of `core` dependencies.

- [ ] **Step 1: Create tabIcon helper**

Create `src/core/navigation/tabIcon.tsx`:

```typescript
import { Ionicons } from "@expo/vector-icons";

export function tabIcon(
  active: keyof typeof Ionicons.glyphMap,
  inactive: keyof typeof Ionicons.glyphMap,
) {
  function TabBarIcon({ color, size, focused }: { color: string; size: number; focused: boolean }) {
    return <Ionicons name={focused ? active : inactive} color={color} size={size} />;
  }
  TabBarIcon.displayName = `${String(active)}TabIcon`;
  return TabBarIcon;
}
```

- [ ] **Step 2: Create TabBarContext**

Create `src/core/navigation/TabBarContext.tsx`:

```typescript
import { createContext, useContext, useRef } from "react";
import { Animated } from "react-native";
import { floatingTabBottom, floatingTabHeight } from "@/shared/theme/spacing";

const TAB_TRAVEL = floatingTabHeight + floatingTabBottom;

type TabBarContextValue = {
  scrollY: Animated.Value;
  tabBarTranslation: Animated.AnimatedDiffClamp;
};

const TabBarContext = createContext<TabBarContextValue | null>(null);

export function TabBarProvider({ children }: { children: React.ReactNode }) {
  const scrollY = useRef(new Animated.Value(0)).current;
  const tabBarTranslation = Animated.diffClamp(scrollY, 0, TAB_TRAVEL);

  return (
    <TabBarContext.Provider value={{ scrollY, tabBarTranslation }}>
      {children}
    </TabBarContext.Provider>
  );
}

export function useTabBar() {
  const ctx = useContext(TabBarContext);
  if (!ctx) throw new Error("useTabBar must be used within TabBarProvider");
  return ctx;
}

export function useTabBarScrollHandler() {
  const { scrollY } = useTabBar();
  return Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: false },
  );
}
```

- [ ] **Step 3: Create FloatingTabBar**

Create `src/core/navigation/FloatingTabBar.tsx`:

```typescript
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/shared/theme/colors";
import { shadows } from "@/shared/theme/shadows";
import { floatingTabBottom, floatingTabHeight } from "@/shared/theme/spacing";
import { useTabBar } from "./TabBarContext";

export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { tabBarTranslation } = useTabBar();
  const insets = useSafeAreaInsets();
  const bottomOffset = floatingTabBottom + insets.bottom;

  return (
    <Animated.View
      style={[
        styles.container,
        { bottom: bottomOffset, transform: [{ translateY: tabBarTranslation }] },
      ]}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label = options.title ?? route.name;
        const isFocused = state.index === index;
        const iconColor = isFocused ? colors.primary : colors.textTertiary;

        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const iconComponent = options.tabBarIcon?.({
          focused: isFocused,
          color: iconColor,
          size: 22,
        });

        return (
          <Pressable
            key={route.key}
            style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={options.tabBarAccessibilityLabel}
          >
            <View style={styles.iconWrap}>{iconComponent}</View>
            <Text style={[styles.label, isFocused && styles.labelActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 16,
    right: 16,
    height: floatingTabHeight,
    backgroundColor: colors.surface,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
    ...shadows.lg,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 16,
    gap: 2,
  },
  tabPressed: { opacity: 0.65 },
  iconWrap: {},
  label: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.textTertiary,
  },
  labelActive: { color: colors.primary },
});
```

- [ ] **Step 4: Verify**

Run: `npm run typecheck`
Expected: No errors in the new files.

- [ ] **Step 5: Commit**

```bash
rtk git add src/core/navigation/tabIcon.tsx src/core/navigation/TabBarContext.tsx src/core/navigation/FloatingTabBar.tsx
rtk git commit -m "feat: add tabIcon helper, TabBarContext (scroll-driven visibility), FloatingTabBar component"
```

---

### Task 10: RootNavigator + AppProviders final assembly

**Files:**
- Modify: `src/core/navigation/RootNavigator.tsx`
- Modify: `src/core/navigation/index.ts`
- Modify: `src/core/providers/AppProviders.tsx`

Wire the `AuthNavigator` (Welcome + Login + Signup screens), replace the default tab bar with `FloatingTabBar`, use `tabIcon` helper with filled/outlined focus states.

- [ ] **Step 1: Update AppProviders to wrap with TabBarProvider**

Replace the full content of `src/core/providers/AppProviders.tsx`:

```typescript
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/core/auth/AuthProvider";
import { TabBarProvider } from "@/core/navigation/TabBarContext";
import { queryClient } from "@/core/query";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TabBarProvider>{children}</TabBarProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
```

- [ ] **Step 2: Rewrite RootNavigator**

Replace the full content of `src/core/navigation/RootNavigator.tsx`:

```typescript
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "@/core/auth";
import { ClientHomeScreen } from "@/features/client/ClientHomeScreen";
import { MissionTrackingScreen } from "@/features/client/MissionTrackingScreen";
import { RequestDetailsScreen } from "@/features/client/RequestDetailsScreen";
import { MissionChatScreen } from "@/features/messages/MissionChatScreen";
import { LoginScreen } from "@/features/onboarding/LoginScreen";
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
    </Stack.Navigator>
  );
}
```

- [ ] **Step 3: Update navigation index**

Replace `src/core/navigation/index.ts`:

```typescript
export { RootNavigator } from "./RootNavigator";
export { TabBarProvider, useTabBar, useTabBarScrollHandler } from "./TabBarContext";
```

- [ ] **Step 4: Verify typecheck**

Run: `npm run typecheck`
Expected: No errors. All navigation types align now that `AuthStack` is registered.

- [ ] **Step 5: Commit**

```bash
rtk git add src/core/navigation/RootNavigator.tsx src/core/navigation/index.ts src/core/providers/AppProviders.tsx
rtk git commit -m "feat: wire AuthNavigator, FloatingTabBar, and harmonized tab icons into RootNavigator"
```

---

### Task 11: Screen scroll integration + final polish

**Files:**
- Modify: `src/shared/components/Screen.tsx`
- Modify: `src/features/client/ClientHomeScreen.tsx`
- Modify: `src/features/worker/WorkerHomeScreen.tsx`
- Modify: `src/features/client/MissionTrackingScreen.tsx`
- Modify: `src/features/profile/ProfileScreen.tsx`
- Modify: `src/features/worker/WorkerWalletScreen.tsx`
- Modify: `src/features/worker/WorkerProfileScreen.tsx`

Screens inside tab navigators need extra bottom padding so content isn't hidden behind the floating tab bar. The two primary scroll screens (ClientHome, WorkerHome) also pass their scroll position to the tab bar to drive the hide-on-scroll behavior.

- [ ] **Step 1: Update Screen component**

Replace the full content of `src/shared/components/Screen.tsx`:

```typescript
import type { ReactNode } from "react";
import { Animated, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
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
};

export function Screen({
  children,
  scroll = true,
  padded = true,
  style,
  contentStyle,
  floatingTabBar,
  onScroll,
}: ScreenProps) {
  const content = (
    <View style={[padded && styles.padded, contentStyle]}>{children}</View>
  );

  return (
    <ErrorBoundary>
      <SafeAreaView style={[styles.safeArea, style]} edges={["top", "left", "right"]}>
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

- [ ] **Step 2: Wire scroll handler into ClientHomeScreen**

In `src/features/client/ClientHomeScreen.tsx`:

Add import at top (after existing imports):
```typescript
import { useTabBarScrollHandler } from "@/core/navigation/TabBarContext";
```

Inside `ClientHomeScreen()` function, after the existing hooks, add:
```typescript
const onScroll = useTabBarScrollHandler();
```

Update the `<Screen` JSX (first line of the return):
```tsx
<Screen contentStyle={styles.screen} floatingTabBar onScroll={onScroll}>
```

- [ ] **Step 3: Wire scroll handler into WorkerHomeScreen**

In `src/features/worker/WorkerHomeScreen.tsx`:

Add import:
```typescript
import { useTabBarScrollHandler } from "@/core/navigation/TabBarContext";
```

Inside `WorkerHomeScreen()`, add:
```typescript
const onScroll = useTabBarScrollHandler();
```

Update Screen:
```tsx
<Screen contentStyle={styles.screen} floatingTabBar onScroll={onScroll}>
```

- [ ] **Step 4: Add floatingTabBar to remaining tab screens**

For each of the following files, find the `<Screen` JSX open tag and add the `floatingTabBar` boolean prop:

`src/features/client/MissionTrackingScreen.tsx`:
```tsx
<Screen floatingTabBar ...rest of existing props...>
```

`src/features/profile/ProfileScreen.tsx`:
```tsx
<Screen floatingTabBar ...rest of existing props...>
```

`src/features/worker/WorkerWalletScreen.tsx`:
```tsx
<Screen floatingTabBar ...rest of existing props...>
```

`src/features/worker/WorkerProfileScreen.tsx`:
```tsx
<Screen floatingTabBar ...rest of existing props...>
```

Read each file first to find the exact `<Screen` line, then add `floatingTabBar` without modifying any other props.

- [ ] **Step 5: Final typecheck and lint**

Run: `npm run typecheck`
Expected: No errors.

Run: `npm run lint`
Expected: 0 errors, ≤ 2 warnings (the two pre-existing stale `eslint-disable` comments in hooks).

- [ ] **Step 6: Commit**

```bash
rtk git add src/shared/components/Screen.tsx src/features/client/ClientHomeScreen.tsx src/features/worker/WorkerHomeScreen.tsx src/features/client/MissionTrackingScreen.tsx src/features/profile/ProfileScreen.tsx src/features/worker/WorkerWalletScreen.tsx src/features/worker/WorkerProfileScreen.tsx
rtk git commit -m "feat: Screen supports floating tab bar clearance and scroll-driven tab hide"
```

---

## Self-Review

### Spec coverage

| Requirement | Covered by |
|------------|-----------|
| Écran login | Task 5 — LoginScreen |
| Inscription client | Tasks 6+7 — SignupRoleScreen → SignupClientScreen |
| Inscription artisan | Tasks 6+8 — SignupRoleScreen → SignupWorkerScreen |
| Harmoniser icônes (filled/outlined) | Task 9 — tabIcon helper with focus state |
| Harmoniser couleurs | Task 1 — `colors.rating`, fix hardcoded `#f59e0b` |
| Harmoniser cards | Cards were already consistent (variant system); floating tab bar is a new card-style component |
| Navigation bottom flottante et arrondie | Tasks 9+10 — FloatingTabBar with `borderRadius: 22` |
| Disparaît lors du scroll | Tasks 9+11 — `Animated.diffClamp` + `useTabBarScrollHandler` |

### Type consistency

- `AuthStackParamList` defined in Task 3, used in Tasks 4–8 for `useNavigation<Nav>()` and `useRoute<Props["route"]>()` — consistent.
- `SignupClient` params: `{ role: "client" }` — used correctly in Task 7 as `route.params.role`.
- `SignupWorker` params: `{ role: "worker" }` — used correctly in Task 8 as `route.params.role`.
- `useSignUp` `SignUpInput` type includes `specialty?: string` (optional) — Task 7 (client) doesn't pass it, Task 8 (worker) does — correct.
- `floatingTabHeight` and `floatingTabBottom` exported from `spacing.ts` in Task 1, imported in Tasks 9 and 11 — consistent naming.
- `tabIcon` function in `tabIcon.tsx` — signature `(active, inactive)` — used with two args in all tab screens in Task 10 — consistent.
- `FloatingTabBar` consumes `tabBarTranslation` from `useTabBar()` — provided by `TabBarProvider` in AppProviders — consistent.

### Architecture invariants

- `shared/components/Screen.tsx` imports only from `shared/theme/spacing` (not from `core`) — no cross-layer violation.
- `core/navigation/FloatingTabBar.tsx` imports from `shared/theme` only — correct.
- `core/navigation/TabBarContext.tsx` imports from `shared/theme/spacing` — correct.
- Feature screens import `useTabBarScrollHandler` from `core/navigation/TabBarContext` — correct (features → core is allowed).
