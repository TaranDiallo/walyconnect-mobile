# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install          # Install dependencies
npm run start        # Start Expo dev server (opens QR code for Expo Go)
npm run ios          # Start with iOS simulator
npm run android      # Start with Android emulator
npm run typecheck    # TypeScript check (tsc --noEmit)
npm run lint         # ESLint via expo lint
npm run check        # typecheck + lint together
```

No test runner is configured yet.

## Environment

Copy `.env.example` to `.env` and fill in:

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

The app works without Supabase credentials — it falls back to mock data from `src/data/marketplace.ts` and a `demoRole` toggle on the Welcome screen.

## Architecture

**On-demand service marketplace** connecting clients (people with tasks) to nearby workers (artisans/tradespeople). Target market is Conakry, Guinea (prices in GNF, French UI).

### Navigation model

`RootNavigator` (native stack) → two separate tab navigators based on role:

- `ClientTabs`: Home (search workers) → Missions → Profile
- `WorkerTabs`: Incoming requests → Wallet → Worker profile → Account

Role selection happens at `WelcomeScreen` before any auth. Navigation is not guarded by auth yet — `demoRole` in `AuthProvider` drives which tab stack is shown.

### Import alias

`@/` maps to `src/`. Always use `@/` imports, never relative paths crossing feature boundaries.

### Source layout

```
src/
  core/
    auth/AuthProvider.tsx     — AuthContext + useAuth hook, demoRole state
    supabase/client.ts        — Supabase client (null when env vars missing)
    providers/AppProviders.tsx
  data/marketplace.ts         — All mock data + domain types for the MVP
  features/
    client/                   — ClientHomeScreen, RequestDetailsScreen, MissionTrackingScreen
    worker/                   — WorkerHomeScreen, WorkerProfileScreen, WorkerWalletScreen
    messages/                 — MissionChatScreen
    onboarding/               — WelcomeScreen (role picker)
    profile/                  — ProfileScreen (shared by both roles)
  navigation/
    RootNavigator.tsx         — Full navigation tree
    types.ts                  — RootStackParamList, ClientTabParamList, WorkerTabParamList
  shared/
    components/               — AppButton, Card, Screen, ScreenHeader, StatusPill, etc.
    theme/                    — colors.ts, spacing.ts, typography.ts
```

### Data layer

Currently all screens pull from static mock data in `src/data/marketplace.ts`. TanStack Query is installed but not yet wired. Supabase calls will go through `src/core/supabase/client.ts` when the backend is ready.

### Mission lifecycle

```
draft → searching → proposed → accepted → en_route → arrived → in_progress → worker_done → client_confirmed → closed
```

Exceptional states: `cancelled`, `disputed`.

### Database

`supabase/migrations/202604270001_mobile_service_marketplace.sql` is the target schema for a **new** Supabase project. Do not apply it to the existing web app's database without a deliberate migration plan — the web app uses `candidat/recruteur` roles which conflict.

Proximity search must use PostGIS (Supabase side), not client-side filtering. `expo-location` is not yet installed — add it with `npx expo install expo-location` when wiring up real geolocation.
