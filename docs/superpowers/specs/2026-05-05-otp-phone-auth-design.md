# OTP Phone Authentication Design

**Date:** 2026-05-05
**Status:** Approved

---

## Goal

Replace the existing email/password authentication with a phone-number OTP flow using Nimba SMS as the SMS provider. New users complete a profile step after OTP verification; returning users are logged in directly. The email/password screens (Login, ForgotPassword, ResetPassword) are deleted entirely.

---

## Architecture

### Auth Flow

```
WelcomeScreen
    ↓
PhoneEntryScreen — user enters +224 XXXXXXXXX
    ↓  supabase.auth.signInWithOtp({ phone })
OtpVerifyScreen — user enters 6-digit code
    ↓  supabase.auth.verifyOtp({ phone, token, type: "sms" })
    ├── existing user (onboarding_complete = true)  → ClientTabs / WorkerTabs
    └── new user      (onboarding_complete = false) → SignupRoleScreen → SignupClient/WorkerScreen
```

### SMS Delivery

Supabase Auth Hook (`send_sms`) intercepts every OTP SMS and calls the `sms-hook` Edge Function, which relays to the Nimba SMS REST API. This keeps SMS credentials off the client and out of the Supabase dashboard auth config.

```
Supabase Auth
    → Auth Hook (send_sms)
        → Edge Function: sms-hook
            → Nimba SMS API (POST)
```

### Three-State RootNavigator

`RootNavigator` reads `session` and `onboarding_complete` from `AuthProvider` and renders one of three trees:

| State | Condition | Renders |
|-------|-----------|---------|
| Unauthenticated | `!session` | `AuthStack` (Welcome → PhoneEntry → OtpVerify) |
| Needs onboarding | `session && !onboarding_complete` | `OnboardingStack` (SignupRole → SignupClient / SignupWorker) |
| Authenticated | `session && onboarding_complete` | `ClientTabs` or `WorkerTabs` (based on `accountType`) |

---

## Screens

### New: PhoneEntryScreen

- Path: `src/features/onboarding/PhoneEntryScreen.tsx`
- Follows existing visual pattern: `← Retour`, logo, title, subtitle, `Input`, `AppButton`
- Single `TextInput` displaying the full number as the user types; `+224` is rendered as non-editable inline text to the left of the input cursor — implemented as a `View` with a fixed `<Text>+224</Text>` followed by a `TextInput` for the digits only
- The `+224` portion is never part of the `TextInput` value and cannot be deleted — `onChangeText` receives only the digits the user typed
- `keyboardType="phone-pad"`, `maxLength={9}` on the digit input
- Full phone assembled as `` `+224${digits}` `` before calling `useRequestOtp`
- Shows inline error on mutation failure
- Button disabled while mutation is pending or digits.length < 9
- On success → navigate to `OtpVerify` with `{ phone: "+224${digits}" }` param

### New: OtpVerifyScreen

- Path: `src/features/onboarding/OtpVerifyScreen.tsx`
- Follows existing visual pattern: `← Retour`, logo, title, subtitle showing masked phone
- Six individual `TextInput` boxes; focus advances automatically on digit entry, retreats on backspace
- "Vérifier" `AppButton` → calls `useVerifyOtp`
- Countdown timer (60 s); "Renvoyer" link enabled after countdown expires → calls `useRequestOtp` again
- On success: `AuthProvider` detects new session via `onAuthStateChange`; `RootNavigator` re-renders based on `onboarding_complete`

### Modified: WelcomeScreen

- Remove "Connexion" and "Créer un compte" buttons
- Single CTA: `AppButton` "Continuer avec mon numéro" → `navigation.navigate("PhoneEntry")`
- Keep `demoRole` picker (small secondary link, shown only when `!hasSupabaseConfig`) for no-backend demo mode
- Remove all email/password references

### Modified: SignupRoleScreen

- No change to UI or logic
- Navigates to `SignupClient` or `SignupWorker` as before

### Modified: SignupClientScreen

- Remove `email` and `password` fields and all related state/validation
- On submit: update `profiles` row (`full_name`, `account_type = "client"`, `onboarding_complete = true`)
- Use `supabase.from("profiles").update(...)` with the current `user.id`

### Modified: SignupWorkerScreen

- Remove `email`, `password`, and `confirmPassword` fields
- On submit: update `profiles` row (`full_name`, `trade`, `account_type = "worker"`, `onboarding_complete = true`)

---

## Hooks

### New: useRequestOtp

- Path: `src/core/auth/useRequestOtp.ts`
- `useMutation` wrapping `supabase.auth.signInWithOtp({ phone })`
- Returns `{ mutate, isPending, error }`

### New: useVerifyOtp

- Path: `src/core/auth/useVerifyOtp.ts`
- `useMutation` wrapping `supabase.auth.verifyOtp({ phone, token, type: "sms" })`
- Returns `{ mutate, isPending, error }`

---

## Edge Function: sms-hook

- Path: `supabase/functions/sms-hook/index.ts`
- Deno runtime, deployed to Supabase Edge Functions
- Receives POST from Supabase Auth Hook:
  ```json
  { "user": { "phone": "+224XXXXXXXXX" }, "sms": { "otp": "123456" } }
  ```
- Formats message: `"Votre code WalyConnect : 123456"`
- Calls Nimba SMS REST API:
  ```
  POST https://api.nimbasms.com/v1/messages
  Authorization: Bearer <NIMBA_SECRET_TOKEN>
  Content-Type: application/json
  { "to": ["+224XXXXXXXXX"], "message": "...", "sender_name": "WalyConn", "service_id": "<NIMBA_SERVICE_ID>" }
  ```
- Returns `{}` (HTTP 200) on success; throws on Nimba error (Supabase will retry)
- Env vars required: `NIMBA_SERVICE_ID`, `NIMBA_SECRET_TOKEN`, `NIMBA_SENDER_NAME`
- Must be registered as an Auth Hook in Supabase Dashboard → Authentication → Hooks → `send_sms`

---

## Database

### Migration: add onboarding_complete

```sql
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS onboarding_complete BOOLEAN NOT NULL DEFAULT FALSE;
```

### Updated trigger handle_new_user

The existing trigger creates a `profiles` row on user creation. It must NOT set `onboarding_complete = TRUE` — that is set explicitly by `SignupClientScreen` / `SignupWorkerScreen` on profile completion.

No trigger change needed if the column defaults to `FALSE`.

---

## AuthProvider Changes

Remove:
- `emailConfirmed: boolean` field
- `resendConfirmationEmail()` method
- `useRequireEmailConfirmed` hook (file deleted)

Add:
- `onboarding_complete: boolean` — fetched alongside `account_type` from `profiles`
- Keep `demoRole` / `setDemoRole` for no-Supabase demo mode

Updated `profiles` query in the `session` effect:
```ts
supabase.from("profiles")
  .select("account_type, onboarding_complete")
  .eq("user_id", session.user.id)
  .single()
```

---

## Navigation Types

### AuthStackParamList (replaces current)

```ts
type AuthStackParamList = {
  Welcome: undefined;
  PhoneEntry: undefined;
  OtpVerify: { phone: string };
};
```

### OnboardingStackParamList (new)

```ts
type OnboardingStackParamList = {
  SignupRole: undefined;
  SignupClient: { role: "client" };
  SignupWorker: { role: "worker" };
};
```

### RootStackParamList (simplified)

- Keep: `Auth: undefined`, `RequestDetails`, `MissionTracking`, `MissionChat`, `WorkerProfile`
- Add: `Onboarding: undefined` — the OnboardingStack (SignupRole → SignupClient/Worker)
- Remove: `ResetPassword: undefined`

---

## Files to Delete

| File | Reason |
|------|--------|
| `src/features/onboarding/LoginScreen.tsx` | Replaced by OTP flow |
| `src/features/onboarding/ForgotPasswordScreen.tsx` | No passwords in OTP auth |
| `src/features/onboarding/ResetPasswordScreen.tsx` | No passwords in OTP auth |
| `src/core/auth/useSignIn.ts` | Replaced by useVerifyOtp |
| `src/core/auth/useSignUp.ts` | Replaced by profile update in signup screens |
| `src/core/auth/useRequireEmailConfirmed.ts` | No email confirmation in OTP auth |
| `src/shared/components/EmailConfirmationBanner.tsx` | No email confirmation in OTP auth |
| `src/core/navigation/navigationRef.ts` | Only needed for deep link reset-password flow |

Also remove from `ClientHomeScreen` and `WorkerHomeScreen`:
- `EmailConfirmationBanner` usage
- `useRequireEmailConfirmed` usage (guards no longer needed — OTP is fully verified)

Remove from `RootNavigator`:
- Deep link handler (`expo-linking` useEffect)
- `ResetPassword` screen registration
- `ForgotPassword` screen in AuthStack

---

## What Does NOT Change

- `WelcomeScreen` visual design (keep existing layout, colors, logo)
- `SignupRoleScreen` UI and logic
- `ClientTabs` / `WorkerTabs` navigation structure
- All post-auth screens (ClientHomeScreen, WorkerHomeScreen, etc.)
- Mock data / demo mode (fallback when `!hasSupabaseConfig`)
- Supabase client setup
- RLS policies

---

## Environment Variables

### App (.env)

No new variables needed — Supabase credentials already present.

### Edge Function (Supabase secrets)

```
NIMBA_SERVICE_ID=<from Nimba dashboard>
NIMBA_SECRET_TOKEN=<from Nimba dashboard>
NIMBA_SENDER_NAME=WalyConn
```

Set via: `supabase secrets set NIMBA_SERVICE_ID=... NIMBA_SECRET_TOKEN=... NIMBA_SENDER_NAME=WalyConn`

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Invalid phone format | Client-side validation before mutation |
| Nimba SMS delivery failure | Edge function throws → Supabase retries; user sees "Échec de l'envoi du code" after retries exhausted |
| Wrong OTP code | `verifyOtp` returns error → show "Code incorrect" inline |
| Expired OTP (10 min Supabase default) | Same error path → user taps "Renvoyer" |
| No Supabase config | Demo mode via `demoRole` picker on WelcomeScreen |

---

## Out of Scope

- Multi-country phone prefix selector (Guinea only: `+224`)
- Biometric / passkey login
- Account deletion
- Phone number change after signup
