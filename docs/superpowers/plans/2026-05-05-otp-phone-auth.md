# OTP Phone Authentication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace email/password auth with phone OTP via Nimba SMS — new users complete a profile step, returning users land directly in the app.

**Architecture:** `signInWithOtp({ phone })` triggers a Supabase Auth Hook that calls an Edge Function which relays to the Nimba SMS REST API. After `verifyOtp` succeeds, the `RootNavigator` reads `onboarding_complete` from the `profiles` table to decide whether to show the onboarding stack or the main tab stack. No email, no passwords, no deep links.

**Tech Stack:** React Native / Expo, Supabase JS SDK v2, TanStack Query useMutation, Supabase Edge Functions (Deno), Nimba SMS REST API, React Navigation v6 (NativeStack + BottomTabs).

---

## File Map

**Created:**
- `supabase/migrations/202605050001_add_onboarding_complete.sql`
- `supabase/functions/sms-hook/index.ts`
- `src/core/auth/useRequestOtp.ts`
- `src/core/auth/useVerifyOtp.ts`
- `src/features/onboarding/PhoneEntryScreen.tsx`
- `src/features/onboarding/OtpVerifyScreen.tsx`

**Modified:**
- `src/shared/types/database.ts` — add `onboarding_complete` to `Profile` type
- `src/core/navigation/types.ts` — replace `AuthStackParamList`, add `OnboardingStackParamList`, update `RootStackParamList`
- `src/core/auth/AuthProvider.tsx` — add `onboarding_complete` + `markOnboardingComplete`, remove email fields
- `src/core/auth/index.ts` — add new hooks, later remove dead exports
- `src/features/onboarding/WelcomeScreen.tsx` — single CTA
- `src/features/onboarding/SignupRoleScreen.tsx` — switch to `OnboardingStackParamList`
- `src/features/onboarding/SignupClientScreen.tsx` — remove email/password, use Supabase update
- `src/features/onboarding/SignupWorkerScreen.tsx` — same
- `src/features/client/ClientHomeScreen.tsx` — remove email banner + guard
- `src/features/worker/WorkerHomeScreen.tsx` — same
- `src/core/navigation/RootNavigator.tsx` — three-state rewrite
- `src/core/navigation/index.ts` — remove `navigationRef` export
- `src/shared/components/index.ts` — remove `EmailConfirmationBanner` export
- `App.tsx` — remove `navigationRef`

**Deleted:**
- `src/features/onboarding/LoginScreen.tsx`
- `src/features/onboarding/ForgotPasswordScreen.tsx`
- `src/features/onboarding/ResetPasswordScreen.tsx`
- `src/core/auth/useSignIn.ts`
- `src/core/auth/useSignUp.ts`
- `src/core/auth/useRequireEmailConfirmed.ts`
- `src/shared/components/EmailConfirmationBanner.tsx`
- `src/core/navigation/navigationRef.ts`

---

## Task 1: DB Migration — add onboarding_complete

**Files:**
- Create: `supabase/migrations/202605050001_add_onboarding_complete.sql`

- [ ] **Step 1: Write migration file**

```sql
-- supabase/migrations/202605050001_add_onboarding_complete.sql
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_complete BOOLEAN NOT NULL DEFAULT FALSE;
```

- [ ] **Step 2: Apply the migration**

Option A — Supabase MCP (if available): use `apply_migration` tool with project `pphizrxhrebhtnntdgtj` and the SQL above.

Option B — Supabase CLI:
```bash
supabase db push
```
Expected: `Applying migration 202605050001_add_onboarding_complete.sql`

- [ ] **Step 3: Verify column exists**

Option A — MCP: use `execute_sql` with `SELECT column_name, data_type, column_default FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'onboarding_complete';`

Option B — CLI:
```bash
supabase db diff
```
Expected output includes `onboarding_complete boolean not null default false`

- [ ] **Step 4: Commit**

```bash
rtk git add supabase/migrations/202605050001_add_onboarding_complete.sql
rtk git commit -m "feat(db): add onboarding_complete column to profiles"
```

---

## Task 2: Navigation types + database.ts Profile type

**Files:**
- Modify: `src/core/navigation/types.ts`
- Modify: `src/shared/types/database.ts`

- [ ] **Step 1: Replace types.ts entirely**

```ts
// src/core/navigation/types.ts
export type AuthStackParamList = {
  Welcome: undefined;
  PhoneEntry: undefined;
  OtpVerify: { phone: string };
};

export type OnboardingStackParamList = {
  SignupRole: undefined;
  SignupClient: { role: "client" };
  SignupWorker: { role: "worker" };
};

export type RootStackParamList = {
  Auth: undefined;
  Onboarding: undefined;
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

- [ ] **Step 2: Add `onboarding_complete` to Profile type in database.ts**

Find the `Profile` type in `src/shared/types/database.ts` (starts around line 22) and add the field before `created_at`:

```ts
export type Profile = {
  id: string;
  user_id: string;
  full_name: string;
  account_type: AccountType;
  phone: string | null;
  city: string | null;
  avatar_url: string | null;
  onboarding_complete: boolean;
  created_at: string;
  updated_at: string;
};
```

- [ ] **Step 3: Typecheck**

```bash
npm run typecheck 2>&1 | head -40
```
Expected: errors only for files that still import `Login`, `ForgotPassword`, `Reset` types — those are resolved in later tasks. Zero errors about `AuthStackParamList`, `OnboardingStackParamList`, or `Profile`.

- [ ] **Step 4: Commit**

```bash
rtk git add src/core/navigation/types.ts src/shared/types/database.ts
rtk git commit -m "feat(types): replace auth nav types with OTP flow, add onboarding_complete to Profile"
```

---

## Task 3: Rewrite AuthProvider

**Files:**
- Modify: `src/core/auth/AuthProvider.tsx`

The key changes: replace `emailConfirmed` + `resendConfirmationEmail` with `onboardingComplete` + `markOnboardingComplete`. Gate `loading` on both session AND profile fetch to prevent navigator flicker.

- [ ] **Step 1: Replace AuthProvider.tsx entirely**

```tsx
// src/core/auth/AuthProvider.tsx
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
  onboardingComplete: boolean;
  demoRole: DemoRole;
  setDemoRole: (role: DemoRole) => void;
  markOnboardingComplete: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: true,
  accountType: null,
  onboardingComplete: false,
  demoRole: null,
  setDemoRole: () => {},
  markOnboardingComplete: () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [demoRole, setDemoRole] = useState<DemoRole>(null);
  const [accountType, setAccountType] = useState<AccountType | null>(null);
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  // Profile fetch — runs whenever session changes.
  // Sets profileLoaded=true immediately when there is no session (nothing to fetch).
  useEffect(() => {
    if (!session?.user || !hasSupabaseConfig || !supabase) {
      setAccountType(null);
      setOnboardingComplete(false);
      setProfileLoaded(true);
      return;
    }
    setProfileLoaded(false);
    supabase
      .from("profiles")
      .select("account_type, onboarding_complete")
      .eq("user_id", session.user.id)
      .single()
      .then(({ data }) => {
        setAccountType((data?.account_type as AccountType) ?? null);
        setOnboardingComplete(data?.onboarding_complete ?? false);
        setProfileLoaded(true);
      });
  }, [session]);

  // Auth session listener
  useEffect(() => {
    if (!hasSupabaseConfig || !supabase) {
      setSessionLoaded(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setSessionLoaded(true);
      if (!nextSession) {
        setAccountType(null);
        setOnboardingComplete(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const loading =
    !sessionLoaded || (Boolean(session) && hasSupabaseConfig && !profileLoaded);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      accountType,
      onboardingComplete,
      demoRole,
      setDemoRole,
      markOnboardingComplete: () => setOnboardingComplete(true),
      signOut: async () => {
        setDemoRole(null);
        setAccountType(null);
        setOnboardingComplete(false);
        if (hasSupabaseConfig && supabase) await supabase.auth.signOut();
        setSession(null);
      },
    }),
    [accountType, demoRole, loading, onboardingComplete, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
```

- [ ] **Step 2: Typecheck**

```bash
npm run typecheck 2>&1 | head -40
```
Expected: errors only in files that still import `emailConfirmed` / `resendConfirmationEmail` (resolved in later tasks). No errors inside AuthProvider itself.

- [ ] **Step 3: Commit**

```bash
rtk git add src/core/auth/AuthProvider.tsx
rtk git commit -m "feat(auth): add onboarding_complete to AuthProvider, remove email confirmation fields"
```

---

## Task 4: OTP mutation hooks

**Files:**
- Create: `src/core/auth/useRequestOtp.ts`
- Create: `src/core/auth/useVerifyOtp.ts`
- Modify: `src/core/auth/index.ts`

- [ ] **Step 1: Create useRequestOtp.ts**

```ts
// src/core/auth/useRequestOtp.ts
import { useMutation } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type RequestOtpInput = { phone: string };

export function useRequestOtp() {
  return useMutation({
    mutationFn: async ({ phone }: RequestOtpInput) => {
      if (!hasSupabaseConfig || !supabase) throw new Error("Non disponible en mode démo.");
      const { error } = await supabase.auth.signInWithOtp({ phone });
      if (error) throw error;
    },
  });
}
```

- [ ] **Step 2: Create useVerifyOtp.ts**

```ts
// src/core/auth/useVerifyOtp.ts
import { useMutation } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type VerifyOtpInput = { phone: string; token: string };

export function useVerifyOtp() {
  return useMutation({
    mutationFn: async ({ phone, token }: VerifyOtpInput) => {
      if (!hasSupabaseConfig || !supabase) throw new Error("Non disponible en mode démo.");
      const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
      if (error) throw error;
    },
  });
}
```

- [ ] **Step 3: Add new exports to auth/index.ts (keep old exports for now)**

```ts
// src/core/auth/index.ts
export { AuthProvider, useAuth } from "./AuthProvider";
export { useSignIn } from "./useSignIn";
export { useSignUp } from "./useSignUp";
export { useRequireEmailConfirmed } from "./useRequireEmailConfirmed";
export { useRequestOtp } from "./useRequestOtp";
export { useVerifyOtp } from "./useVerifyOtp";
```

- [ ] **Step 4: Typecheck**

```bash
npm run typecheck 2>&1 | head -20
```
Expected: no new errors introduced by the two new files.

- [ ] **Step 5: Commit**

```bash
rtk git add src/core/auth/useRequestOtp.ts src/core/auth/useVerifyOtp.ts src/core/auth/index.ts
rtk git commit -m "feat(auth): add useRequestOtp and useVerifyOtp OTP mutation hooks"
```

---

## Task 5: Edge Function — sms-hook

**Files:**
- Create: `supabase/functions/sms-hook/index.ts`

> **Note:** The Nimba SMS API endpoint and payload structure below are based on the spec. Verify against the Nimba dashboard docs before deploying.

- [ ] **Step 1: Create the functions directory and write the edge function**

```bash
mkdir -p supabase/functions/sms-hook
```

```ts
// supabase/functions/sms-hook/index.ts
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const NIMBA_API_URL = "https://api.nimbasms.com/v1/messages";

serve(async (req: Request) => {
  const payload = await req.json();

  const phone: string = payload.user?.phone ?? "";
  const otp: string = payload.sms?.otp ?? "";

  if (!phone || !otp) {
    return new Response(JSON.stringify({ error: "Missing phone or otp" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const serviceId = Deno.env.get("NIMBA_SERVICE_ID") ?? "";
  const secretToken = Deno.env.get("NIMBA_SECRET_TOKEN") ?? "";
  const senderName = Deno.env.get("NIMBA_SENDER_NAME") ?? "WalyConn";

  const message = `Votre code WalyConnect : ${otp}`;

  const response = await fetch(NIMBA_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: [phone],
      message,
      sender_name: senderName,
      service_id: serviceId,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Nimba SMS error ${response.status}: ${text}`);
  }

  return new Response(JSON.stringify({}), {
    headers: { "Content-Type": "application/json" },
  });
});
```

- [ ] **Step 2: Set Supabase secrets (requires Supabase CLI logged in)**

```bash
supabase secrets set \
  NIMBA_SERVICE_ID=<your-service-id> \
  NIMBA_SECRET_TOKEN=<your-secret-token> \
  NIMBA_SENDER_NAME=WalyConn
```

Expected: `Finished supabase secrets set`

- [ ] **Step 3: Deploy the edge function**

```bash
supabase functions deploy sms-hook --project-ref pphizrxhrebhtnntdgtj
```

Expected: `Deployed Function sms-hook`

- [ ] **Step 4: Register Auth Hook in Supabase Dashboard (manual)**

1. Go to [Supabase Dashboard](https://supabase.com/dashboard) → project `pphizrxhrebhtnntdgtj`
2. Authentication → Hooks
3. Enable **"Send SMS"** hook
4. Set URL to the deployed Edge Function URL (shown after deploy, format: `https://pphizrxhrebhtnntdgtj.supabase.co/functions/v1/sms-hook`)
5. Save

- [ ] **Step 5: Commit**

```bash
rtk git add supabase/functions/sms-hook/index.ts
rtk git commit -m "feat(edge-fn): add sms-hook edge function for Nimba SMS OTP delivery"
```

---

## Task 6: PhoneEntryScreen

**Files:**
- Create: `src/features/onboarding/PhoneEntryScreen.tsx`

- [ ] **Step 1: Create PhoneEntryScreen.tsx**

```tsx
// src/features/onboarding/PhoneEntryScreen.tsx
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRequestOtp } from "@/core/auth/useRequestOtp";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function PhoneEntryScreen() {
  const navigation = useNavigation<Nav>();
  const [digits, setDigits] = useState("");
  const requestOtp = useRequestOtp();

  const handleSend = () => {
    const phone = `+224${digits}`;
    requestOtp.mutate(
      { phone },
      { onSuccess: () => navigation.navigate("OtpVerify", { phone }) }
    );
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Text style={styles.title}>{"Mon numéro"}</Text>
      <Text style={styles.subtitle}>
        {"Entrez votre numéro pour recevoir un code de vérification par SMS."}
      </Text>

      <Text style={styles.label}>{"Numéro de téléphone"}</Text>
      <View style={styles.phoneRow}>
        <View style={styles.prefix}>
          <Text style={styles.prefixText}>{"🇬🇳 +224"}</Text>
        </View>
        <View style={styles.divider} />
        <TextInput
          style={styles.digitInput}
          value={digits}
          onChangeText={(t) => setDigits(t.replace(/\D/g, ""))}
          keyboardType="phone-pad"
          maxLength={9}
          placeholder="6XX XXX XXX"
          placeholderTextColor={colors.textTertiary}
          autoFocus
        />
      </View>

      {requestOtp.error ? (
        <Text style={styles.errorText}>{requestOtp.error.message}</Text>
      ) : null}

      <AppButton
        label="Recevoir le code"
        onPress={handleSend}
        loading={requestOtp.isPending}
        disabled={digits.length < 9}
        style={styles.cta}
      />

      <Text style={styles.hint}>{"Un SMS vous sera envoyé via Nimba SMS"}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  back: { marginBottom: spacing.xxl },
  backText: { ...typography.body, color: colors.primary },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xxxl },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  phoneRow: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.xl,
  },
  prefix: { paddingHorizontal: spacing.md },
  prefixText: { ...typography.body, color: colors.text },
  divider: { width: 1, height: 24, backgroundColor: colors.border, marginRight: spacing.md },
  digitInput: {
    flex: 1,
    paddingRight: spacing.lg,
    ...typography.body,
    color: colors.text,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginBottom: spacing.lg },
  hint: { ...typography.caption, color: colors.textTertiary, textAlign: "center" },
});
```

- [ ] **Step 2: Typecheck**

```bash
npm run typecheck 2>&1 | head -20
```
Expected: no errors in PhoneEntryScreen.tsx. (RootNavigator still fails on missing imports — that's resolved in Task 12.)

- [ ] **Step 3: Commit**

```bash
rtk git add src/features/onboarding/PhoneEntryScreen.tsx
rtk git commit -m "feat(auth): add PhoneEntryScreen with fixed +224 prefix input"
```

---

## Task 7: OtpVerifyScreen

**Files:**
- Create: `src/features/onboarding/OtpVerifyScreen.tsx`

- [ ] **Step 1: Create OtpVerifyScreen.tsx**

```tsx
// src/features/onboarding/OtpVerifyScreen.tsx
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRequestOtp } from "@/core/auth/useRequestOtp";
import { useVerifyOtp } from "@/core/auth/useVerifyOtp";
import type { AuthStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = NativeStackScreenProps<AuthStackParamList, "OtpVerify">;
type Nav = NativeStackNavigationProp<AuthStackParamList>;

const RESEND_DELAY = 60;

export function OtpVerifyScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Props["route"]>();
  const { phone } = route.params;

  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_DELAY);
  const inputs = useRef<(TextInput | null)[]>([]);

  const requestOtp = useRequestOtp();
  const verifyOtp = useVerifyOtp();

  useEffect(() => {
    if (secondsLeft === 0) return;
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [secondsLeft]);

  const handleChange = useCallback(
    (text: string, index: number) => {
      const digit = text.replace(/\D/g, "").slice(-1);
      const next = [...digits];
      next[index] = digit;
      setDigits(next);
      if (digit && index < 5) inputs.current[index + 1]?.focus();
    },
    [digits]
  );

  const handleKeyPress = useCallback(
    (key: string, index: number) => {
      if (key === "Backspace" && !digits[index] && index > 0) {
        inputs.current[index - 1]?.focus();
      }
    },
    [digits]
  );

  const otp = digits.join("");
  const isComplete = otp.length === 6;

  const handleVerify = () => {
    if (!isComplete) return;
    verifyOtp.mutate({ phone, token: otp });
    // On success: AuthProvider.onAuthStateChange fires → session set →
    // profile fetched → RootNavigator re-renders to OnboardingStack or tabs.
  };

  const handleResend = () => {
    setDigits(["", "", "", "", "", ""]);
    setSecondsLeft(RESEND_DELAY);
    verifyOtp.reset();
    requestOtp.mutate({ phone });
    inputs.current[0]?.focus();
  };

  const maskedPhone = phone.replace(/(\+224)(\d{3})(\d+)/, "$1 $2 ***");
  const error = verifyOtp.error?.message ?? requestOtp.error?.message ?? null;

  return (
    <Screen contentStyle={styles.screen}>
      <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
        <Text style={styles.backText}>{"← Retour"}</Text>
      </Pressable>

      <Text style={styles.title}>{"Vérification"}</Text>
      <Text style={styles.subtitle}>
        {"Code envoyé au "}
        <Text style={styles.phone}>{maskedPhone}</Text>
      </Text>

      <View style={styles.otpRow}>
        {digits.map((digit, i) => (
          <TextInput
            key={i}
            ref={(el) => {
              inputs.current[i] = el;
            }}
            style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
            value={digit}
            onChangeText={(t) => handleChange(t, i)}
            onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, i)}
            keyboardType="number-pad"
            maxLength={1}
            selectTextOnFocus
          />
        ))}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <AppButton
        label="Vérifier"
        onPress={handleVerify}
        loading={verifyOtp.isPending}
        disabled={!isComplete}
        style={styles.cta}
      />

      <View style={styles.resendRow}>
        {secondsLeft > 0 ? (
          <Text style={styles.resendHint}>
            {"Renvoyer le code dans "}
            <Text style={styles.resendTimer}>{secondsLeft}s</Text>
          </Text>
        ) : (
          <Pressable onPress={handleResend} hitSlop={8} disabled={requestOtp.isPending}>
            <Text style={[styles.resendLink, requestOtp.isPending && styles.disabled]}>
              {"Renvoyer le code"}
            </Text>
          </Pressable>
        )}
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
  phone: { ...typography.bodyMedium, color: colors.text },
  otpRow: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    marginBottom: spacing.xl,
  },
  otpBox: {
    width: 44,
    height: 52,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    textAlign: "center",
    ...typography.h2,
    color: colors.text,
  },
  otpBoxFilled: { borderColor: colors.primary, backgroundColor: colors.primarySubtle },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginBottom: spacing.xl },
  resendRow: { alignItems: "center" },
  resendHint: { ...typography.caption, color: colors.textTertiary },
  resendTimer: { ...typography.captionStrong, color: colors.primary },
  resendLink: { ...typography.body, color: colors.primary },
  disabled: { opacity: 0.5 },
});
```

- [ ] **Step 2: Typecheck**

```bash
npm run typecheck 2>&1 | head -20
```
Expected: no errors in OtpVerifyScreen.tsx.

- [ ] **Step 3: Commit**

```bash
rtk git add src/features/onboarding/OtpVerifyScreen.tsx
rtk git commit -m "feat(auth): add OtpVerifyScreen with 6-box input and countdown resend"
```

---

## Task 8: Simplify WelcomeScreen

**Files:**
- Modify: `src/features/onboarding/WelcomeScreen.tsx`

- [ ] **Step 1: Replace WelcomeScreen.tsx**

```tsx
// src/features/onboarding/WelcomeScreen.tsx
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
          <AppButton
            label="Continuer avec mon numéro"
            onPress={() => navigation.navigate("PhoneEntry")}
          />
        ) : (
          <>
            <Text style={styles.demoNote}>{"Mode démo — choisissez un rôle"}</Text>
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

- [ ] **Step 2: Typecheck**

```bash
npm run typecheck 2>&1 | head -20
```
Expected: WelcomeScreen passes. Note: WelcomeScreen no longer references `Login` or `SignupRole` — those nav routes are gone from `AuthStackParamList`, so this verifies the type is correct.

- [ ] **Step 3: Commit**

```bash
rtk git add src/features/onboarding/WelcomeScreen.tsx
rtk git commit -m "feat(auth): simplify WelcomeScreen to single OTP CTA"
```

---

## Task 9: Rewrite SignupClientScreen and SignupWorkerScreen

**Files:**
- Modify: `src/features/onboarding/SignupClientScreen.tsx`
- Modify: `src/features/onboarding/SignupWorkerScreen.tsx`

Remove email/password fields. On submit, update the `profiles` row directly using the authenticated user's ID, then call `markOnboardingComplete()` which triggers `RootNavigator` to render the tab stacks.

- [ ] **Step 1: Replace SignupClientScreen.tsx**

```tsx
// src/features/onboarding/SignupClientScreen.tsx
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/core/auth";
import type { OnboardingStackParamList } from "@/core/navigation/types";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<OnboardingStackParamList>;

export function SignupClientScreen() {
  const navigation = useNavigation<Nav>();
  const { user, markOnboardingComplete } = useAuth();
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (!fullName.trim()) {
      setError("Veuillez entrer votre nom complet.");
      return;
    }
    if (!hasSupabaseConfig || !supabase || !user) {
      setError("Non disponible en mode démo.");
      return;
    }
    setLoading(true);
    try {
      const { error: dbError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          account_type: "client",
          phone: user.phone ?? null,
          onboarding_complete: true,
        })
        .eq("user_id", user.id);
      if (dbError) throw dbError;
      markOnboardingComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de la création du profil.");
    } finally {
      setLoading(false);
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
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <AppButton
        label={"Créer mon compte"}
        onPress={handleSubmit}
        loading={loading}
        style={styles.cta}
      />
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
  errorText: {
    ...typography.caption,
    color: colors.danger,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginBottom: spacing.xl },
});
```

- [ ] **Step 2: Replace SignupWorkerScreen.tsx**

```tsx
// src/features/onboarding/SignupWorkerScreen.tsx
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/core/auth";
import type { OnboardingStackParamList } from "@/core/navigation/types";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<OnboardingStackParamList>;

export function SignupWorkerScreen() {
  const navigation = useNavigation<Nav>();
  const { user, markOnboardingComplete } = useAuth();
  const [fullName, setFullName] = useState("");
  const [trade, setTrade] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (!fullName.trim() || !trade.trim()) {
      setError("Tous les champs sont obligatoires.");
      return;
    }
    if (!hasSupabaseConfig || !supabase || !user) {
      setError("Non disponible en mode démo.");
      return;
    }
    setLoading(true);
    try {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          account_type: "worker",
          phone: user.phone ?? null,
          onboarding_complete: true,
        })
        .eq("user_id", user.id);
      if (profileError) throw profileError;

      // Create worker_profiles row. upsert in case it already exists.
      const { error: wpError } = await supabase.from("worker_profiles").upsert({
        user_id: user.id,
        headline: trade.trim(),
        is_available: false,
        verification_status: "pending",
      });
      if (wpError) console.warn("[SignupWorkerScreen] worker_profiles upsert:", wpError.message);

      markOnboardingComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de la création du profil.");
    } finally {
      setLoading(false);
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
          label={"Votre spécialité"}
          leftIcon="construct-outline"
          value={trade}
          onChangeText={setTrade}
          placeholder={"Ex: Plombier, Électricien, Menuisier…"}
          autoCapitalize="words"
        />
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <AppButton
        label={"Créer mon compte"}
        onPress={handleSubmit}
        loading={loading}
        style={styles.cta}
      />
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
  errorText: {
    ...typography.caption,
    color: colors.danger,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  cta: { marginBottom: spacing.xl },
});
```

- [ ] **Step 3: Typecheck**

```bash
npm run typecheck 2>&1 | head -20
```
Expected: no errors in the two signup screens. Note: `useSignUp` is no longer imported by either.

- [ ] **Step 4: Commit**

```bash
rtk git add src/features/onboarding/SignupClientScreen.tsx src/features/onboarding/SignupWorkerScreen.tsx
rtk git commit -m "feat(auth): rewrite signup screens — OTP profile update, remove email/password fields"
```

---

## Task 10: Update SignupRoleScreen nav type

**Files:**
- Modify: `src/features/onboarding/SignupRoleScreen.tsx`

SignupRoleScreen is now mounted inside `OnboardingStack`, not `AuthStack`. Only the type import changes; the entire UI and logic stay the same.

- [ ] **Step 1: Replace the two type imports**

Find and replace in `src/features/onboarding/SignupRoleScreen.tsx`:

Old:
```ts
import type { AuthStackParamList } from "@/core/navigation/types";
// ...
type Nav = NativeStackNavigationProp<AuthStackParamList>;
```

New:
```ts
import type { OnboardingStackParamList } from "@/core/navigation/types";
// ...
type Nav = NativeStackNavigationProp<OnboardingStackParamList>;
```

- [ ] **Step 2: Typecheck**

```bash
npm run typecheck 2>&1 | head -20
```
Expected: no errors in SignupRoleScreen.tsx.

- [ ] **Step 3: Commit**

```bash
rtk git add src/features/onboarding/SignupRoleScreen.tsx
rtk git commit -m "fix(nav): switch SignupRoleScreen to OnboardingStackParamList"
```

---

## Task 11: Remove EmailConfirmationBanner from ClientHomeScreen and WorkerHomeScreen

**Files:**
- Modify: `src/features/client/ClientHomeScreen.tsx`
- Modify: `src/features/worker/WorkerHomeScreen.tsx`

OTP verification is complete by the time users reach these screens — no email banner or guard needed.

- [ ] **Step 1: Update ClientHomeScreen.tsx**

Remove the following lines:

```ts
// DELETE these two imports:
import { useRequireEmailConfirmed } from "@/core/auth";
import { EmailConfirmationBanner } from "@/shared/components/EmailConfirmationBanner";
```

```ts
// DELETE this line inside the component:
const requireEmailConfirmed = useRequireEmailConfirmed();
```

Replace the `<Screen>` opening tag — remove `banner` prop:

Old:
```tsx
<Screen contentStyle={styles.screen} floatingTabBar onScroll={onScroll} banner={<EmailConfirmationBanner />}>
```
New:
```tsx
<Screen contentStyle={styles.screen} floatingTabBar onScroll={onScroll}>
```

Unwrap the two `requireEmailConfirmed` calls:

Old (category card):
```tsx
onPress={() => requireEmailConfirmed(() => navigation.navigate("RequestDetails", { categoryId: cat.id }))}
```
New:
```tsx
onPress={() => navigation.navigate("RequestDetails", { categoryId: cat.id })}
```

Old (worker card):
```tsx
onPress={() => requireEmailConfirmed(() => navigation.navigate("RequestDetails", { workerId: worker.id }))}
```
New:
```tsx
onPress={() => navigation.navigate("RequestDetails", { workerId: worker.id })}
```

- [ ] **Step 2: Update WorkerHomeScreen.tsx**

Remove the following lines:

```ts
// DELETE these two imports:
import { useRequireEmailConfirmed } from "@/core/auth";
import { EmailConfirmationBanner } from "@/shared/components/EmailConfirmationBanner";
```

```ts
// DELETE this line inside the component:
const requireEmailConfirmed = useRequireEmailConfirmed();
```

Replace the `<Screen>` opening tag — remove `banner` prop:

Old:
```tsx
<Screen contentStyle={styles.screen} floatingTabBar onScroll={onScroll} banner={<EmailConfirmationBanner />}>
```
New:
```tsx
<Screen contentStyle={styles.screen} floatingTabBar onScroll={onScroll}>
```

Unwrap the `requireEmailConfirmed` call on the Switch:

Old:
```tsx
onValueChange={(v) => requireEmailConfirmed(() => toggle.mutate(v))}
```
New:
```tsx
onValueChange={(v) => toggle.mutate(v)}
```

- [ ] **Step 3: Typecheck**

```bash
npm run typecheck 2>&1 | head -20
```
Expected: no errors in ClientHomeScreen.tsx or WorkerHomeScreen.tsx.

- [ ] **Step 4: Commit**

```bash
rtk git add src/features/client/ClientHomeScreen.tsx src/features/worker/WorkerHomeScreen.tsx
rtk git commit -m "feat(auth): remove email confirmation banner and guard from home screens"
```

---

## Task 12: Rewrite RootNavigator — three-state

**Files:**
- Modify: `src/core/navigation/RootNavigator.tsx`

Three rendering states: unauthenticated (`AuthStack`), authenticated-needs-onboarding (`OnboardingStack`), authenticated-complete (`ClientTabs`/`WorkerTabs`). Remove the deep link handler, `navigationRef`, and all deleted screen imports.

- [ ] **Step 1: Replace RootNavigator.tsx entirely**

```tsx
// src/core/navigation/RootNavigator.tsx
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
```

- [ ] **Step 2: Typecheck**

```bash
npm run typecheck 2>&1 | head -30
```
Expected: errors only for `navigationRef` still imported in `App.tsx` and `navigation/index.ts` — those are cleaned in Task 13. No errors inside RootNavigator itself.

- [ ] **Step 3: Commit**

```bash
rtk git add src/core/navigation/RootNavigator.tsx
rtk git commit -m "feat(nav): rewrite RootNavigator with three-state OTP flow"
```

---

## Task 13: Cleanup App.tsx, navigation/index.ts, shared/components/index.ts

**Files:**
- Modify: `App.tsx`
- Modify: `src/core/navigation/index.ts`
- Modify: `src/shared/components/index.ts`

- [ ] **Step 1: Update App.tsx — remove navigationRef**

Old `App.tsx`:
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

New `App.tsx`:
```tsx
import { NavigationContainer } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { AppProviders } from "@/core/providers/AppProviders";
import { RootNavigator } from "@/core/navigation";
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
```

- [ ] **Step 2: Update navigation/index.ts — remove navigationRef export**

```ts
// src/core/navigation/index.ts
export { RootNavigator } from "./RootNavigator";
export { TabBarProvider, useTabBar, useTabBarScrollHandler } from "./TabBarContext";
export type { RootStackParamList, ClientTabParamList, WorkerTabParamList } from "./types";
```

- [ ] **Step 3: Update shared/components/index.ts — remove EmailConfirmationBanner export**

```ts
// src/shared/components/index.ts
export { AppButton } from "./AppButton";
export { ArrivalMap } from "./ArrivalMap";
export { Avatar } from "./Avatar";
export { BrandMark } from "./BrandMark";
export { Card } from "./Card";
export { Divider } from "./Divider";
export { EmptyState } from "./EmptyState";
export { ErrorBoundary } from "./ErrorBoundary";
export { IconBadge } from "./IconBadge";
export { Input } from "./Input";
export { Screen } from "./Screen";
export { ScreenHeader } from "./ScreenHeader";
export { Skeleton, SkeletonCard } from "./Skeleton";
export { StatusPill } from "./StatusPill";
```

- [ ] **Step 4: Typecheck**

```bash
npm run typecheck 2>&1 | head -30
```
Expected: errors only for the 8 files being deleted (still on disk) — those clear in Task 14. Zero errors in App.tsx, navigation/index.ts, or shared/components/index.ts.

- [ ] **Step 5: Commit**

```bash
rtk git add App.tsx src/core/navigation/index.ts src/shared/components/index.ts
rtk git commit -m "chore: remove navigationRef and EmailConfirmationBanner from index exports"
```

---

## Task 14: Delete obsolete files and final cleanup

**Files:**
- Delete: 8 files listed below
- Modify: `src/core/auth/index.ts` (remove dead exports)

- [ ] **Step 1: Delete the 8 obsolete files**

```bash
rm src/features/onboarding/LoginScreen.tsx
rm src/features/onboarding/ForgotPasswordScreen.tsx
rm src/features/onboarding/ResetPasswordScreen.tsx
rm src/core/auth/useSignIn.ts
rm src/core/auth/useSignUp.ts
rm src/core/auth/useRequireEmailConfirmed.ts
rm src/shared/components/EmailConfirmationBanner.tsx
rm src/core/navigation/navigationRef.ts
```

- [ ] **Step 2: Remove dead exports from auth/index.ts**

```ts
// src/core/auth/index.ts
export { AuthProvider, useAuth } from "./AuthProvider";
export { useRequestOtp } from "./useRequestOtp";
export { useVerifyOtp } from "./useVerifyOtp";
```

- [ ] **Step 3: Run full typecheck — must be clean**

```bash
npm run typecheck
```
Expected: **zero errors**. If any errors remain, fix them before the next step.

- [ ] **Step 4: Run lint**

```bash
npm run lint
```
Expected: no errors (warnings are acceptable).

- [ ] **Step 5: Commit**

```bash
rtk git add -A
rtk git commit -m "feat(auth): complete OTP phone auth — remove email/password screens and dead code"
```

---

## Manual Verification Checklist

After all tasks complete, start the dev server and verify these flows:

```bash
npm run start
```

**New user flow:**
1. App opens → WelcomeScreen with single "Continuer avec mon numéro" button
2. Tap → PhoneEntryScreen: `+224` prefix is fixed, type 9 digits, button enables
3. Tap "Recevoir le code" → Nimba SMS sends OTP → navigate to OtpVerifyScreen
4. Enter 6-digit code → "Vérifier" → session created → profile loaded → `onboarding_complete = false` → OnboardingStack appears
5. Choose role → fill name → "Créer mon compte" → `onboarding_complete = true` in DB → tab stack appears
6. Correct tab stack shown (ClientTabs for client, WorkerTabs for worker)

**Returning user flow:**
1. Same steps 1–3
2. OTP verified → `onboarding_complete = true` → tab stack shown directly (no onboarding)

**Demo mode (no Supabase config):**
1. WelcomeScreen shows "Mode démo" picker
2. Choose client or worker → correct tab stack shown immediately

**Resend / error flows:**
- Wait 60s on OtpVerifyScreen → "Renvoyer le code" link appears
- Enter wrong code → inline "Code incorrect" error
- Backspace on empty OTP box → focus retreats to previous box
