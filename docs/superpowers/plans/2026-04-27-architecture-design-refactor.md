# Architecture & Design Refactor — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure the codebase into isolated, autonomous services (core / features / shared) and upgrade the design system to a clean, modern, professional standard.

**Architecture:** Each feature owns its data-fetching hooks and may only import from `@/core/` and `@/shared/` — never from other features. Core services (auth, navigation, query) are singletons with clear barrel exports. Shared components are generic and know nothing about business logic.

**Tech Stack:** Expo ~55, React Native 0.83, TypeScript strict, React Navigation v7, Supabase JS v2, TanStack Query v5, `@expo/vector-icons` (Ionicons).

**Rule for every hook:** When `hasSupabaseConfig` is false, return mock data from `@/data/fixtures` so the app runs without a `.env` file.

---

## File Map — What gets created / moved / modified

```
CREATE  src/shared/types/database.ts          — TypeScript types from SQL migration
CREATE  src/shared/types/index.ts             — barrel
CREATE  src/shared/theme/shadows.ts           — platform-aware shadow scale
CREATE  src/shared/theme/index.ts             — barrel for all theme tokens
CREATE  src/shared/components/Avatar.tsx      — initials + photo avatar
CREATE  src/shared/components/Input.tsx       — TextInput with label/error
CREATE  src/shared/components/Skeleton.tsx    — loading skeleton blocks
CREATE  src/shared/components/EmptyState.tsx  — empty state with icon/title/CTA
CREATE  src/shared/components/ErrorBoundary.tsx
CREATE  src/shared/components/Divider.tsx
CREATE  src/core/navigation/RootNavigator.tsx — auth-aware navigator (moved)
CREATE  src/core/navigation/types.ts          — nav param types (moved)
CREATE  src/core/navigation/index.ts          — barrel
CREATE  src/core/query/client.ts              — QueryClient singleton
CREATE  src/core/query/index.ts               — barrel
CREATE  src/core/auth/index.ts                — barrel
CREATE  src/features/client/hooks/useNearbyWorkers.ts
CREATE  src/features/client/hooks/useServiceRequest.ts
CREATE  src/features/client/hooks/useMissionTracking.ts
CREATE  src/features/worker/hooks/useIncomingRequests.ts
CREATE  src/features/worker/hooks/useWorkerProfile.ts
CREATE  src/features/worker/hooks/useWallet.ts
CREATE  src/features/messages/hooks/useMissionMessages.ts
CREATE  src/features/profile/hooks/useProfile.ts
CREATE  src/data/fixtures.ts                  — mock data constants (renamed)

MODIFY  src/shared/theme/colors.ts
MODIFY  src/shared/theme/typography.ts
MODIFY  src/shared/components/AppButton.tsx   — add loading state
MODIFY  src/shared/components/Card.tsx        — add variants + shadows
MODIFY  src/shared/components/Screen.tsx      — wrap with ErrorBoundary
MODIFY  src/shared/components/StatusPill.tsx  — add optional icon prop
MODIFY  src/core/auth/AuthProvider.tsx        — load real account_type from profiles
MODIFY  src/core/providers/AppProviders.tsx   — use core/query
MODIFY  src/features/onboarding/WelcomeScreen.tsx    — design refresh
MODIFY  src/features/client/ClientHomeScreen.tsx      — hooks + design
MODIFY  src/features/worker/WorkerHomeScreen.tsx      — hooks + design
MODIFY  src/features/messages/MissionChatScreen.tsx   — useMissionMessages
MODIFY  src/features/profile/ProfileScreen.tsx        — useProfile
MODIFY  App.tsx                               — update navigation import

DELETE  src/navigation/RootNavigator.tsx      — replaced by src/core/navigation/
DELETE  src/navigation/types.ts               — replaced by src/core/navigation/
DELETE  src/data/marketplace.ts               — replaced by src/data/fixtures.ts
```

---

## Task 1 — Shared TypeScript types from database schema

**Files:**
- Create: `src/shared/types/database.ts`
- Create: `src/shared/types/index.ts`

These types are derived 1-to-1 from the SQL migration. They are the single source of truth for any data coming from Supabase.

- [ ] **Step 1: Create database types**

```typescript
// src/shared/types/database.ts

export type AccountType = "client" | "worker" | "admin";

export type ServiceRequestStatus =
  | "draft"
  | "searching"
  | "proposed"
  | "accepted"
  | "en_route"
  | "arrived"
  | "in_progress"
  | "worker_done"
  | "client_confirmed"
  | "closed"
  | "cancelled"
  | "disputed";

export type AssignmentStatus = "proposed" | "accepted" | "declined" | "expired" | "cancelled";

export type UrgencyLevel = "now" | "today" | "scheduled";

export type VerificationStatus = "pending" | "verified" | "rejected";

export type Profile = {
  id: string;
  user_id: string;
  full_name: string;
  account_type: AccountType;
  phone: string | null;
  city: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export type ServiceCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  active: boolean;
  created_at: string;
};

export type WorkerProfile = {
  user_id: string;
  headline: string | null;
  bio: string | null;
  category_ids: string[];
  base_city: string | null;
  service_radius_km: number;
  min_price: number | null;
  is_available: boolean;
  verification_status: VerificationStatus;
  rating: number;
  completed_jobs: number;
  last_location: unknown | null;
  last_location_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ServiceRequest = {
  id: string;
  client_id: string;
  category_id: string | null;
  title: string;
  description: string;
  address: string;
  city: string | null;
  urgency: UrgencyLevel;
  status: ServiceRequestStatus;
  assigned_worker_id: string | null;
  scheduled_for: string | null;
  estimated_price: number | null;
  final_price: number | null;
  client_validated_at: string | null;
  worker_validated_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type RequestAssignment = {
  id: string;
  request_id: string;
  worker_id: string;
  status: AssignmentStatus;
  proposed_at: string;
  responded_at: string | null;
};

export type MissionMessage = {
  id: string;
  request_id: string;
  sender_id: string;
  content: string;
  read_at: string | null;
  created_at: string;
};

export type Review = {
  id: string;
  request_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

// RPC return type for find_available_workers()
export type AvailableWorker = {
  worker_id: string;
  full_name: string;
  rating: number;
  completed_jobs: number;
  distance_m: number;
};
```

- [ ] **Step 2: Create barrel**

```typescript
// src/shared/types/index.ts
export * from "./database";
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
rtk tsc
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
rtk git add src/shared/types/
rtk git commit -m "feat: add TypeScript types from Supabase schema"
```

---

## Task 2 — Design tokens: colors, typography, shadows

**Files:**
- Modify: `src/shared/theme/colors.ts`
- Modify: `src/shared/theme/typography.ts`
- Create: `src/shared/theme/shadows.ts`
- Create: `src/shared/theme/index.ts`

**Goal:** A richer token set with proper semantic hierarchy. Backward-compatible — all existing token names are kept, only values or new entries are added.

- [ ] **Step 1: Replace colors.ts**

```typescript
// src/shared/theme/colors.ts

export const colors = {
  // Brand
  primary: "#136db4",
  primaryDark: "#0f5a9a",
  primaryLight: "#1a85d6",
  primarySubtle: "#e8f2fb",
  primaryText: "#0d5fa0",

  // Surfaces
  background: "#f5f6f8",
  surface: "#ffffff",
  surfaceAlt: "#eef0f3",
  surfaceRaised: "#ffffff",
  overlay: "rgba(0,0,0,0.04)" as string,

  // Borders
  border: "#e2e6eb",
  borderStrong: "#c8cdd6",
  borderFocus: "#136db4",

  // Text hierarchy
  text: "#0e1117",
  textSecondary: "#576070",
  textTertiary: "#8e97a5",
  textDisabled: "#bfc5ce",
  textInverse: "#ffffff",

  // Semantic — success
  success: "#0d7a44",
  successSubtle: "#e8f5ee",
  successText: "#085c33",

  // Semantic — warning
  warning: "#b06515",
  warningSubtle: "#fef5e4",
  warningText: "#8a4e10",

  // Semantic — danger
  danger: "#d12b20",
  dangerSubtle: "#fce8e6",
  dangerText: "#a82219",

  // Utilities
  white: "#ffffff",
  black: "#000000",
  transparent: "transparent" as string,

  // ── Legacy aliases (keep to avoid breaking existing screens) ──
  muted: "#576070",
  mutedSoft: "#8e97a5",
  ink: "#0e1117",
  brand: "#136db4",
  brandSubtle: "#e8f2fb",
  accent: "#136db4",
  accentSubtle: "#e8f2fb",
  blue: "#136db4",
  blueSubtle: "#e8f2fb",
} as const;
```

- [ ] **Step 2: Replace typography.ts**

```typescript
// src/shared/theme/typography.ts

export const typography = {
  display: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "800" as const,
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "700" as const,
    letterSpacing: -0.3,
  },
  h1: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700" as const,
    letterSpacing: -0.2,
  },
  h2: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700" as const,
  },
  h3: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600" as const,
  },
  bodyLarge: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "400" as const,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "500" as const,
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600" as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "400" as const,
  },
  captionStrong: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600" as const,
  },
  overline: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "700" as const,
    letterSpacing: 0.5,
  },
} as const;
```

- [ ] **Step 3: Create shadows.ts**

```typescript
// src/shared/theme/shadows.ts
import { Platform } from "react-native";

const ios = (h: number, r: number, o: number) => ({
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: h },
  shadowOpacity: o,
  shadowRadius: r,
});

export const shadows = {
  none: {},
  sm: Platform.select({ ios: ios(1, 3, 0.06), android: { elevation: 2 }, default: {} })!,
  md: Platform.select({ ios: ios(2, 8, 0.08), android: { elevation: 4 }, default: {} })!,
  lg: Platform.select({ ios: ios(4, 16, 0.10), android: { elevation: 8 }, default: {} })!,
} as const;
```

- [ ] **Step 4: Create theme barrel**

```typescript
// src/shared/theme/index.ts
export { colors } from "./colors";
export { typography } from "./typography";
export { spacing, radii } from "./spacing";
export { shadows } from "./shadows";
```

- [ ] **Step 5: Verify**

```bash
rtk tsc
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
rtk git add src/shared/theme/
rtk git commit -m "feat: upgrade design tokens — colors, typography, shadows"
```

---

## Task 3 — New shared components

**Files:**
- Create: `src/shared/components/Avatar.tsx`
- Create: `src/shared/components/Input.tsx`
- Create: `src/shared/components/Skeleton.tsx`
- Create: `src/shared/components/EmptyState.tsx`
- Create: `src/shared/components/ErrorBoundary.tsx`
- Create: `src/shared/components/Divider.tsx`

- [ ] **Step 1: Create Avatar.tsx**

```typescript
// src/shared/components/Avatar.tsx
import { Image, StyleSheet, Text, View } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";

type AvatarProps = {
  name: string;
  uri?: string | null;
  size?: number;
};

export function Avatar({ name, uri, size = 44 }: AvatarProps) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

  const radius = size * 0.25;
  const fontSize = size * 0.38;

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.base, { width: size, height: size, borderRadius: radius }]}
      />
    );
  }

  return (
    <View style={[styles.base, styles.fallback, { width: size, height: size, borderRadius: radius }]}>
      <Text style={[styles.initials, { fontSize }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  fallback: {
    backgroundColor: colors.primarySubtle,
  },
  initials: {
    color: colors.primaryText,
    fontWeight: "700",
    lineHeight: undefined,
  },
});
```

- [ ] **Step 2: Create Input.tsx**

```typescript
// src/shared/components/Input.tsx
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type InputProps = TextInputProps & {
  label?: string;
  error?: string;
};

export function Input({ label, error, style, ...props }: InputProps) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        {...props}
        style={[styles.input, error ? styles.inputError : null, style]}
        placeholderTextColor={colors.textTertiary}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.text,
  },
  input: {
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    ...typography.body,
    color: colors.text,
  },
  inputError: {
    borderColor: colors.danger,
  },
  error: {
    ...typography.caption,
    color: colors.danger,
  },
});
```

- [ ] **Step 3: Create Skeleton.tsx**

```typescript
// src/shared/components/Skeleton.tsx
import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View, type ViewStyle } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";

type SkeletonProps = {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: ViewStyle;
};

export function Skeleton({ width = "100%", height = 16, radius = radii.sm, style }: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[styles.base, { width, height, borderRadius: radius, opacity }, style]}
    />
  );
}

export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <Skeleton width={44} height={44} radius={10} />
      <View style={styles.cardLines}>
        <Skeleton height={14} width="60%" />
        <Skeleton height={12} width="40%" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surfaceAlt,
  },
  card: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 12,
    marginBottom: 10,
  },
  cardLines: {
    flex: 1,
    gap: 8,
  },
});
```

- [ ] **Step 4: Create EmptyState.tsx**

```typescript
// src/shared/components/EmptyState.tsx
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type EmptyStateProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={32} color={colors.textTertiary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <AppButton label={actionLabel} onPress={onAction} variant="outline" style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingVertical: spacing.huge,
    paddingHorizontal: spacing.xxxl,
    gap: spacing.sm,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  title: {
    ...typography.h3,
    color: colors.text,
    textAlign: "center",
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
  },
  action: {
    marginTop: spacing.lg,
    alignSelf: "stretch",
  },
});
```

- [ ] **Step 5: Create ErrorBoundary.tsx**

```typescript
// src/shared/components/ErrorBoundary.tsx
import { Component, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = {
  children: ReactNode;
  fallback?: ReactNode;
};

type State = {
  hasError: boolean;
  message: string;
};

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): State {
    const message = error instanceof Error ? error.message : "Une erreur est survenue.";
    return { hasError: true, message };
  }

  reset = () => this.setState({ hasError: false, message: "" });

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Quelque chose s'est mal passé</Text>
          <Text style={styles.message}>{this.state.message}</Text>
          <AppButton label="Réessayer" onPress={this.reset} variant="outline" style={styles.btn} />
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xxxl,
    gap: spacing.md,
  },
  title: {
    ...typography.h2,
    color: colors.text,
    textAlign: "center",
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
  },
  btn: {
    marginTop: spacing.lg,
    alignSelf: "stretch",
  },
});
```

- [ ] **Step 6: Create Divider.tsx**

```typescript
// src/shared/components/Divider.tsx
import { StyleSheet, View } from "react-native";
import { colors } from "@/shared/theme/colors";

export function Divider() {
  return <View style={styles.line} />;
}

const styles = StyleSheet.create({
  line: {
    height: 1,
    backgroundColor: colors.border,
  },
});
```

- [ ] **Step 7: Verify**

```bash
rtk tsc
```

Expected: no errors.

- [ ] **Step 8: Commit**

```bash
rtk git add src/shared/components/Avatar.tsx src/shared/components/Input.tsx src/shared/components/Skeleton.tsx src/shared/components/EmptyState.tsx src/shared/components/ErrorBoundary.tsx src/shared/components/Divider.tsx
rtk git commit -m "feat: add Avatar, Input, Skeleton, EmptyState, ErrorBoundary, Divider components"
```

---

## Task 4 — Upgrade existing shared components

**Files:**
- Modify: `src/shared/components/AppButton.tsx`
- Modify: `src/shared/components/Card.tsx`
- Modify: `src/shared/components/Screen.tsx`
- Modify: `src/shared/components/StatusPill.tsx`

- [ ] **Step 1: Rewrite AppButton.tsx — add loading state**

```typescript
// src/shared/components/AppButton.tsx
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii } from "@/shared/theme/spacing";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";

type AppButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: ReactNode;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

const spinnerColor: Record<ButtonVariant, string> = {
  primary: colors.white,
  secondary: colors.text,
  outline: colors.text,
  ghost: colors.primary,
  danger: colors.white,
};

export function AppButton({
  label,
  onPress,
  icon,
  variant = "primary",
  disabled,
  loading,
  style,
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor[variant]} />
      ) : (
        <>
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text style={[styles.label, labelStyles[variant]]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const labelStyles = StyleSheet.create({
  primary: { color: colors.white },
  secondary: { color: colors.text },
  outline: { color: colors.text },
  ghost: { color: colors.primary },
  danger: { color: colors.white },
});

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radii.md,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.surfaceAlt },
  outline: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  ghost: { backgroundColor: "transparent" },
  danger: { backgroundColor: colors.danger },
  disabled: { opacity: 0.45 },
  pressed: { transform: [{ scale: 0.97 }] },
  icon: { alignItems: "center", justifyContent: "center" },
  label: { fontSize: 15, fontWeight: "700" },
});
```

- [ ] **Step 2: Rewrite Card.tsx — add variants and shadow**

```typescript
// src/shared/components/Card.tsx
import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";

type CardVariant = "default" | "elevated" | "flat" | "outlined";

type CardProps = {
  children: ReactNode;
  variant?: CardVariant;
  style?: StyleProp<ViewStyle>;
  padding?: number;
};

export function Card({ children, variant = "default", style, padding = spacing.lg }: CardProps) {
  return (
    <View style={[styles.base, variantStyles[variant], { padding }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
});

const variantStyles = StyleSheet.create({
  default: {
    ...shadows.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  elevated: {
    ...shadows.md,
  },
  flat: {
    backgroundColor: colors.surfaceAlt,
  },
  outlined: {
    borderWidth: 1,
    borderColor: colors.border,
  },
});
```

- [ ] **Step 3: Rewrite Screen.tsx — integrate ErrorBoundary**

```typescript
// src/shared/components/Screen.tsx
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";
import { colors } from "@/shared/theme/colors";
import { spacing } from "@/shared/theme/spacing";

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
};

export function Screen({ children, scroll = true, padded = true, style, contentStyle }: ScreenProps) {
  const content = (
    <View style={[padded && styles.padded, contentStyle]}>
      {children}
    </View>
  );

  return (
    <ErrorBoundary>
      <SafeAreaView style={[styles.safeArea, style]} edges={["top", "left", "right"]}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {content}
          </ScrollView>
        ) : content}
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
  padded: {
    padding: spacing.xl,
  },
});
```

- [ ] **Step 4: Rewrite StatusPill.tsx — add icon prop**

```typescript
// src/shared/components/StatusPill.tsx
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";

type PillVariant = "neutral" | "active" | "success" | "warning" | "danger";

type StatusPillProps = {
  label: string;
  variant?: PillVariant;
  icon?: keyof typeof Ionicons.glyphMap;
};

const pillColors: Record<PillVariant, { bg: string; text: string }> = {
  neutral: { bg: colors.surfaceAlt, text: colors.textSecondary },
  active: { bg: colors.primarySubtle, text: colors.primaryText },
  success: { bg: colors.successSubtle, text: colors.successText },
  warning: { bg: colors.warningSubtle, text: colors.warning },
  danger: { bg: colors.dangerSubtle, text: colors.dangerText },
};

export function StatusPill({ label, variant = "neutral", icon }: StatusPillProps) {
  const { bg, text } = pillColors[variant];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={text} /> : null}
      <Text style={[styles.label, { color: text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs - 1,
    borderRadius: radii.pill,
    alignSelf: "flex-start",
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
});
```

- [ ] **Step 5: Verify**

```bash
rtk tsc
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
rtk git add src/shared/components/AppButton.tsx src/shared/components/Card.tsx src/shared/components/Screen.tsx src/shared/components/StatusPill.tsx
rtk git commit -m "feat: upgrade AppButton (loading), Card (variants+shadows), Screen (ErrorBoundary), StatusPill (icon)"
```

---

## Task 5 — Core: QueryClient isolation

**Files:**
- Create: `src/core/query/client.ts`
- Create: `src/core/query/index.ts`
- Modify: `src/core/providers/AppProviders.tsx`

- [ ] **Step 1: Create QueryClient module**

```typescript
// src/core/query/client.ts
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      gcTime: 5 * 60_000,
    },
    mutations: {
      retry: 0,
    },
  },
});
```

- [ ] **Step 2: Create barrel**

```typescript
// src/core/query/index.ts
export { queryClient } from "./client";
```

- [ ] **Step 3: Update AppProviders.tsx to import from core/query**

```typescript
// src/core/providers/AppProviders.tsx
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/core/auth/AuthProvider";
import { queryClient } from "@/core/query";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
```

- [ ] **Step 4: Verify**

```bash
rtk tsc
```

- [ ] **Step 5: Commit**

```bash
rtk git add src/core/query/ src/core/providers/AppProviders.tsx
rtk git commit -m "feat: isolate QueryClient to core/query"
```

---

## Task 6 — Core: navigation restructure + auth guard

**Files:**
- Create: `src/core/navigation/types.ts`
- Create: `src/core/navigation/RootNavigator.tsx`
- Create: `src/core/navigation/index.ts`
- Modify: `App.tsx`
- Delete: `src/navigation/` directory

The navigator is now **auth-aware**: it shows the `Welcome` screen when no session and no `demoRole` are present, and routes to the correct tab stack based on role.

- [ ] **Step 1: Create src/core/navigation/types.ts**

```typescript
// src/core/navigation/types.ts
export type RootStackParamList = {
  Welcome: undefined;
  ClientTabs: undefined;
  WorkerTabs: undefined;
  RequestDetails: { categoryId?: string; workerId?: string } | undefined;
  MissionTracking: { source?: "client" | "worker" } | undefined;
  MissionChat: { source?: "client" | "worker" } | undefined;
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

- [ ] **Step 2: Create src/core/navigation/RootNavigator.tsx**

This replaces `src/navigation/RootNavigator.tsx` with an auth-guarded version. When neither `session` nor `demoRole` is set, only the Welcome screen is accessible.

```typescript
// src/core/navigation/RootNavigator.tsx
import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "@/core/auth/AuthProvider";
import { ClientHomeScreen } from "@/features/client/ClientHomeScreen";
import { MissionTrackingScreen } from "@/features/client/MissionTrackingScreen";
import { RequestDetailsScreen } from "@/features/client/RequestDetailsScreen";
import { MissionChatScreen } from "@/features/messages/MissionChatScreen";
import { WelcomeScreen } from "@/features/onboarding/WelcomeScreen";
import { ProfileScreen } from "@/features/profile/ProfileScreen";
import { WorkerHomeScreen } from "@/features/worker/WorkerHomeScreen";
import { WorkerProfileScreen } from "@/features/worker/WorkerProfileScreen";
import { WorkerWalletScreen } from "@/features/worker/WorkerWalletScreen";
import { colors } from "@/shared/theme/colors";
import type { ClientTabParamList, RootStackParamList, WorkerTabParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const ClientTab = createBottomTabNavigator<ClientTabParamList>();
const WorkerTab = createBottomTabNavigator<WorkerTabParamList>();

const TAB_BAR_STYLE = {
  screenOptions: {
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.textTertiary,
    tabBarStyle: {
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
      height: 76,
      paddingTop: 8,
      paddingBottom: 14,
    },
    tabBarLabelStyle: {
      fontSize: 11,
      fontWeight: "600" as const,
    },
  },
};

function icon(name: keyof typeof Ionicons.glyphMap) {
  return function TabIcon({ color, size }: { color: string; size: number }) {
    return <Ionicons name={name} color={color} size={size} />;
  };
}

function ClientTabs() {
  return (
    <ClientTab.Navigator {...TAB_BAR_STYLE}>
      <ClientTab.Screen name="ClientHome" component={ClientHomeScreen} options={{ title: "Accueil", tabBarIcon: icon("search") }} />
      <ClientTab.Screen name="ClientMissions" component={MissionTrackingScreen} options={{ title: "Mission", tabBarIcon: icon("location") }} />
      <ClientTab.Screen name="ClientProfile" component={ProfileScreen} options={{ title: "Profil", tabBarIcon: icon("person-circle") }} />
    </ClientTab.Navigator>
  );
}

function WorkerTabs() {
  return (
    <WorkerTab.Navigator {...TAB_BAR_STYLE}>
      <WorkerTab.Screen name="WorkerHome" component={WorkerHomeScreen} options={{ title: "Demandes", tabBarIcon: icon("briefcase") }} />
      <WorkerTab.Screen name="WorkerWallet" component={WorkerWalletScreen} options={{ title: "Gains", tabBarIcon: icon("wallet") }} />
      <WorkerTab.Screen name="WorkerProfileHome" component={WorkerProfileScreen} options={{ title: "Métier", tabBarIcon: icon("construct") }} />
      <WorkerTab.Screen name="WorkerAccount" component={ProfileScreen} options={{ title: "Compte", tabBarIcon: icon("person-circle") }} />
    </WorkerTab.Navigator>
  );
}

export function RootNavigator() {
  const { session, demoRole, loading } = useAuth();

  // Show nothing during auth state hydration (AsyncStorage read)
  if (loading) return null;

  const isAuthenticated = Boolean(session || demoRole);
  const isWorker =
    demoRole === "worker" ||
    (session?.user.user_metadata?.account_type as string) === "worker";

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!isAuthenticated ? (
        // ── Unauthenticated ──────────────────────────────────────────────────
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
      ) : isWorker ? (
        // ── Worker ──────────────────────────────────────────────────────────
        <>
          <Stack.Screen name="WorkerTabs" component={WorkerTabs} />
          <Stack.Screen name="MissionTracking" component={MissionTrackingScreen} />
          <Stack.Screen name="MissionChat" component={MissionChatScreen} />
          <Stack.Screen name="WorkerProfile" component={WorkerProfileScreen} />
        </>
      ) : (
        // ── Client ──────────────────────────────────────────────────────────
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

- [ ] **Step 3: Create navigation barrel**

```typescript
// src/core/navigation/index.ts
export { RootNavigator } from "./RootNavigator";
export type { RootStackParamList, ClientTabParamList, WorkerTabParamList } from "./types";
```

- [ ] **Step 4: Update App.tsx import**

```typescript
// App.tsx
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

- [ ] **Step 5: Update all screens that import from `@/navigation/types`**

Find all occurrences:

```bash
grep -r "@/navigation" /Users/haussman/devStudio/walyconnect-mobile/src --include="*.ts" --include="*.tsx" -l
```

For each file found, replace `@/navigation/types` with `@/core/navigation/types` and `@/navigation/RootNavigator` with `@/core/navigation`.

- [ ] **Step 6: Delete old navigation directory**

```bash
rm -rf /Users/haussman/devStudio/walyconnect-mobile/src/navigation
```

- [ ] **Step 7: Verify**

```bash
rtk tsc
```

Expected: no errors.

- [ ] **Step 8: Commit**

```bash
rtk git add src/core/navigation/ App.tsx src/features/
rtk git commit -m "feat: move navigation to core/, add auth guard to RootNavigator"
```

---

## Task 7 — Core: AuthProvider loads real profile role

**Files:**
- Modify: `src/core/auth/AuthProvider.tsx`
- Create: `src/core/auth/index.ts`

When Supabase is configured and a session exists, the provider fetches the user's `profiles.account_type` and exposes it via `accountType`. When Supabase is not configured, `demoRole` drives the app as before.

- [ ] **Step 1: Rewrite AuthProvider.tsx**

```typescript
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
  accountType: AccountType | null;  // real role from DB
  demoRole: DemoRole;               // fallback for demo / no-Supabase
  setDemoRole: (role: DemoRole) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: true,
  accountType: null,
  demoRole: null,
  setDemoRole: () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoRole, setDemoRole] = useState<DemoRole>(null);
  const [accountType, setAccountType] = useState<AccountType | null>(null);

  // Fetch account_type from profiles when session changes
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
      setDemoRole,
      signOut: async () => {
        setDemoRole(null);
        setAccountType(null);
        if (hasSupabaseConfig && supabase) await supabase.auth.signOut();
        setSession(null);
      },
    }),
    [accountType, demoRole, loading, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
```

- [ ] **Step 2: Create auth barrel**

```typescript
// src/core/auth/index.ts
export { AuthProvider, useAuth } from "./AuthProvider";
```

- [ ] **Step 3: Update RootNavigator to use accountType**

In `src/core/navigation/RootNavigator.tsx`, update the `isWorker` check:

```typescript
// replace the isWorker line with:
const isWorker =
  demoRole === "worker" ||
  accountType === "worker";
```

- [ ] **Step 4: Verify**

```bash
rtk tsc
```

- [ ] **Step 5: Commit**

```bash
rtk git add src/core/auth/
rtk git commit -m "feat: AuthProvider loads account_type from profiles table"
```

---

## Task 8 — Mock data fixtures + feature hooks

**Files:**
- Create: `src/data/fixtures.ts` (rename from marketplace.ts, types extracted)
- Create: `src/features/client/hooks/useNearbyWorkers.ts`
- Create: `src/features/client/hooks/useServiceRequest.ts`
- Create: `src/features/client/hooks/useMissionTracking.ts`
- Create: `src/features/worker/hooks/useIncomingRequests.ts`
- Create: `src/features/worker/hooks/useWorkerProfile.ts`
- Create: `src/features/worker/hooks/useWallet.ts`
- Create: `src/features/messages/hooks/useMissionMessages.ts`
- Create: `src/features/profile/hooks/useProfile.ts`

The **pattern for every hook**: try Supabase when configured, fall back to fixtures otherwise. This means the app works with or without a backend at all times.

- [ ] **Step 1: Create src/data/fixtures.ts**

Move all constant data from `src/data/marketplace.ts` into `fixtures.ts`, keeping only the data objects (types now live in `src/shared/types/database.ts`). Add display-layer types that the mock data needs.

```typescript
// src/data/fixtures.ts
// Mock data for development / demo mode (no Supabase connection)

export type WorkerPreview = {
  id: string;
  name: string;
  trade: string;
  rating: number;
  completedJobs: number;
  distanceKm: number;
  etaMinutes: number;
  priceHint: string;
  available: boolean;
};

export type RequestPreview = {
  id: string;
  categorySlug: string;
  category: string;
  title: string;
  address: string;
  distanceKm: number;
  budget: string;
  urgency: "Maintenant" | "Aujourd'hui" | "Planifié";
};

export type ChatMessage = {
  id: string;
  sender: "client" | "worker";
  authorName: string;
  text: string;
  time: string;
};

export type WalletTransaction = {
  id: string;
  label: string;
  date: string;
  amount: string;
  status: "Payé" | "En attente";
};

export const fixedServiceCategories = [
  { id: "plumbing", slug: "plumbing", name: "Plomberie", description: "Fuite, robinet, canalisation", icon: "water", color: "#136db4" },
  { id: "electricity", slug: "electricity", name: "Électricité", description: "Panne, prise, éclairage", icon: "flash", color: "#136db4" },
  { id: "carpentry", slug: "carpentry", name: "Menuiserie", description: "Porte, meuble, montage", icon: "hammer", color: "#136db4" },
  { id: "painting", slug: "painting", name: "Peinture", description: "Mur, retouche, rénovation", icon: "color-palette", color: "#136db4" },
  { id: "masonry", slug: "masonry", name: "Maçonnerie", description: "Réparation, pose, finition", icon: "cube", color: "#136db4" },
  { id: "cleaning", slug: "cleaning", name: "Nettoyage", description: "Maison, bureau, chantier", icon: "sparkles", color: "#136db4" },
];

export const fixedNearbyWorkers: WorkerPreview[] = [
  { id: "worker-alpha", name: "Mamadou Diallo", trade: "Plombier", rating: 4.9, completedJobs: 128, distanceKm: 1.2, etaMinutes: 14, priceHint: "À partir de 80 000 GNF", available: true },
  { id: "worker-beta", name: "Aïssatou Camara", trade: "Électricienne", rating: 4.8, completedJobs: 96, distanceKm: 2.4, etaMinutes: 22, priceHint: "À partir de 100 000 GNF", available: true },
  { id: "worker-gamma", name: "Ibrahima Barry", trade: "Menuisier", rating: 4.7, completedJobs: 73, distanceKm: 3.1, etaMinutes: 31, priceHint: "Devis sur place", available: false },
];

export const fixedIncomingRequests: RequestPreview[] = [
  { id: "req-001", categorySlug: "plumbing", category: "Plomberie", title: "Fuite sous évier", address: "Ratoma, Conakry", distanceKm: 1.4, budget: "80 000 - 120 000 GNF", urgency: "Maintenant" },
  { id: "req-002", categorySlug: "electricity", category: "Électricité", title: "Remplacer deux prises", address: "Kipé, Conakry", distanceKm: 2.8, budget: "100 000 GNF", urgency: "Aujourd'hui" },
];

export const fixedActiveMission = {
  id: "mission-001",
  title: "Fuite d'eau dans la cuisine",
  category: "Plomberie",
  status: "en_route" as const,
  workerName: "Mamadou Diallo",
  workerTrade: "Plombier",
  etaMinutes: 12,
  address: "Nongo, Conakry",
  priceHint: "80 000 - 120 000 GNF",
};

export const fixedChatMessages: ChatMessage[] = [
  { id: "msg-001", sender: "client", authorName: "Alpha Diallo", text: "Bonjour, la fuite est sous l'évier de la cuisine.", time: "09:18" },
  { id: "msg-002", sender: "worker", authorName: "Mamadou Diallo", text: "Bien reçu. J'arrive dans quelques minutes avec le matériel.", time: "09:19" },
  { id: "msg-003", sender: "client", authorName: "Alpha Diallo", text: "Parfait, je suis sur place.", time: "09:20" },
];

export const fixedWalletSummary = {
  balance: "420 000 GNF",
  pending: "120 000 GNF",
  nextPayout: "Vendredi",
  payoutMethod: "Orange Money · 6XX XX XX XX",
  transactions: [
    { id: "txn-001", label: "Fuite sous évier", date: "Aujourd'hui", amount: "+120 000 GNF", status: "En attente" as const },
    { id: "txn-002", label: "Installation prise", date: "Hier", amount: "+100 000 GNF", status: "Payé" as const },
    { id: "txn-003", label: "Réparation robinet", date: "24 avr.", amount: "+200 000 GNF", status: "Payé" as const },
  ] satisfies WalletTransaction[],
};

export const fixedClientProfile = {
  name: "Alpha Diallo",
  email: "alpha@walyconnect.com",
  phone: "+224 6XX XX XX XX",
  city: "Nongo, Conakry",
};

export const fixedWorkerAccountSettings = [
  { label: "Disponibilité", value: "Active" },
  { label: "Rayon d'intervention", value: "8 km" },
  { label: "Mode de paiement", value: "Orange Money" },
  { label: "Vérification", value: "En attente" },
];
```

- [ ] **Step 2: Create useNearbyWorkers.ts**

```typescript
// src/features/client/hooks/useNearbyWorkers.ts
import { useQuery } from "@tanstack/react-query";
import { fixedNearbyWorkers, type WorkerPreview } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useNearbyWorkers(categorySlug?: string) {
  return useQuery<WorkerPreview[]>({
    queryKey: ["workers", "nearby", categorySlug ?? "all"],
    queryFn: async () => {
      if (!hasSupabaseConfig || !supabase) {
        return fixedNearbyWorkers.filter((w) =>
          w.available && (!categorySlug || w.trade.toLowerCase().includes(categorySlug))
        );
      }
      // TODO: call supabase.rpc("find_available_workers", { _category_id, _lat, _lng })
      // Requires expo-location for real coordinates
      return fixedNearbyWorkers.filter((w) => w.available);
    },
    staleTime: 30_000,
  });
}
```

- [ ] **Step 3: Create useServiceRequest.ts**

```typescript
// src/features/client/hooks/useServiceRequest.ts
import { useMutation, useQuery } from "@tanstack/react-query";
import { fixedActiveMission } from "@/data/fixtures";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import type { UrgencyLevel } from "@/shared/types/database";

type CreateRequestInput = {
  categoryId: string;
  title: string;
  description: string;
  address: string;
  urgency: UrgencyLevel;
};

export function useActiveServiceRequest(requestId?: string) {
  return useQuery({
    queryKey: ["serviceRequest", requestId ?? "active"],
    queryFn: async () => {
      if (!requestId || !hasSupabaseConfig || !supabase) return fixedActiveMission;
      const { data, error } = await supabase
        .from("service_requests")
        .select("*")
        .eq("id", requestId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: true,
  });
}

export function useCreateServiceRequest() {
  return useMutation({
    mutationFn: async (input: CreateRequestInput) => {
      if (!hasSupabaseConfig || !supabase) {
        return { id: `mock-${Date.now()}`, ...input };
      }
      const { data, error } = await supabase
        .from("service_requests")
        .insert({
          category_id: input.categoryId,
          title: input.title,
          description: input.description,
          address: input.address,
          urgency: input.urgency,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceRequest"] });
    },
  });
}
```

- [ ] **Step 4: Create useMissionTracking.ts**

```typescript
// src/features/client/hooks/useMissionTracking.ts
import { useQuery } from "@tanstack/react-query";
import { fixedActiveMission } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useMissionTracking(requestId?: string) {
  return useQuery({
    queryKey: ["mission", requestId ?? "active"],
    queryFn: async () => {
      if (!requestId || !hasSupabaseConfig || !supabase) return fixedActiveMission;
      const { data, error } = await supabase
        .from("service_requests")
        .select("*, profiles!assigned_worker_id(full_name, avatar_url)")
        .eq("id", requestId)
        .single();
      if (error) throw error;
      return data;
    },
    refetchInterval: 10_000, // poll every 10s until Realtime is wired
  });
}
```

- [ ] **Step 5: Create useIncomingRequests.ts**

```typescript
// src/features/worker/hooks/useIncomingRequests.ts
import { useQuery } from "@tanstack/react-query";
import { fixedIncomingRequests, type RequestPreview } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useIncomingRequests() {
  const { user } = useAuth();

  return useQuery<RequestPreview[]>({
    queryKey: ["requests", "incoming", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return fixedIncomingRequests;
      const { data, error } = await supabase
        .from("request_assignments")
        .select("*, service_requests(*, service_categories(name, icon, slug))")
        .eq("worker_id", user.id)
        .eq("status", "proposed");
      if (error) throw error;
      return (data ?? []).map((a: any) => ({
        id: a.service_requests.id,
        categorySlug: a.service_requests.service_categories?.slug ?? "",
        category: a.service_requests.service_categories?.name ?? "",
        title: a.service_requests.title,
        address: a.service_requests.address,
        distanceKm: 0,
        budget: a.service_requests.estimated_price
          ? `${a.service_requests.estimated_price} GNF`
          : "Devis",
        urgency: "Maintenant" as const,
      }));
    },
    staleTime: 15_000,
  });
}
```

- [ ] **Step 6: Create useWorkerProfile.ts**

```typescript
// src/features/worker/hooks/useWorkerProfile.ts
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";
import type { WorkerProfile } from "@/shared/types/database";

export function useWorkerProfile() {
  const { user } = useAuth();

  return useQuery<WorkerProfile | null>({
    queryKey: ["workerProfile", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return null;
      const { data, error } = await supabase
        .from("worker_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: Boolean(user),
  });
}

export function useToggleAvailability() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (isAvailable: boolean) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("worker_profiles")
        .update({ is_available: isAvailable })
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workerProfile"] });
    },
  });
}
```

- [ ] **Step 7: Create useWallet.ts**

```typescript
// src/features/worker/hooks/useWallet.ts
import { useQuery } from "@tanstack/react-query";
import { fixedWalletSummary } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useWallet() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["wallet", user?.id],
    queryFn: async () => {
      // Real implementation will query a payments/payouts table
      if (!user || !hasSupabaseConfig || !supabase) return fixedWalletSummary;
      return fixedWalletSummary;
    },
    staleTime: 60_000,
  });
}
```

- [ ] **Step 8: Create useMissionMessages.ts**

```typescript
// src/features/messages/hooks/useMissionMessages.ts
import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { fixedChatMessages, type ChatMessage } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useMissionMessages(requestId: string | undefined) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const channelRef = useRef<RealtimeChannel | null>(null);

  const query = useQuery<ChatMessage[]>({
    queryKey: ["messages", requestId],
    queryFn: async () => {
      if (!requestId || !hasSupabaseConfig || !supabase) return fixedChatMessages;
      const { data, error } = await supabase
        .from("mission_messages")
        .select("*, profiles!sender_id(full_name)")
        .eq("request_id", requestId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((m: any) => ({
        id: m.id,
        sender: m.sender_id === user?.id ? ("client" as const) : ("worker" as const),
        authorName: m.profiles?.full_name ?? "Inconnu",
        text: m.content,
        time: new Date(m.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
      }));
    },
    enabled: Boolean(requestId),
  });

  // Subscribe to Realtime for live updates
  useEffect(() => {
    if (!requestId || !hasSupabaseConfig || !supabase) return;
    channelRef.current = supabase
      .channel(`messages:${requestId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "mission_messages", filter: `request_id=eq.${requestId}` }, () => {
        qc.invalidateQueries({ queryKey: ["messages", requestId] });
      })
      .subscribe();
    return () => {
      channelRef.current?.unsubscribe();
    };
  }, [requestId, qc]);

  const send = useMutation({
    mutationFn: async (content: string) => {
      if (!requestId || !hasSupabaseConfig || !supabase) {
        // Optimistic local-only insert for demo
        return;
      }
      const { error } = await supabase
        .from("mission_messages")
        .insert({ request_id: requestId, sender_id: user?.id, content });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["messages", requestId] });
    },
  });

  return { ...query, send };
}
```

- [ ] **Step 9: Create useProfile.ts**

```typescript
// src/features/profile/hooks/useProfile.ts
import { useMutation, useQuery } from "@tanstack/react-query";
import { fixedClientProfile } from "@/data/fixtures";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";
import type { Profile } from "@/shared/types/database";

export function useProfile() {
  const { user } = useAuth();

  return useQuery<Profile | null>({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) {
        return {
          id: "demo",
          user_id: "demo",
          full_name: fixedClientProfile.name,
          account_type: "client" as const,
          phone: fixedClientProfile.phone,
          city: fixedClientProfile.city,
          avatar_url: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: true,
  });
}

export function useUpdateProfile() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (updates: Partial<Pick<Profile, "full_name" | "phone" | "city" | "avatar_url">>) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
```

- [ ] **Step 10: Verify**

```bash
rtk tsc
```

- [ ] **Step 11: Commit**

```bash
rtk git add src/data/fixtures.ts src/features/
rtk git commit -m "feat: add feature hooks with Supabase/fixture fallback pattern"
```

---

## Task 9 — Update screens to use hooks (remove direct fixture imports)

**Files:**
- Modify: `src/features/client/ClientHomeScreen.tsx`
- Modify: `src/features/worker/WorkerHomeScreen.tsx`
- Modify: `src/features/messages/MissionChatScreen.tsx`
- Modify: `src/features/profile/ProfileScreen.tsx`

**Rule:** No screen may import from `@/data/*` directly — all data goes through hooks.

- [ ] **Step 1: Rewrite ClientHomeScreen.tsx**

```typescript
// src/features/client/ClientHomeScreen.tsx
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNearbyWorkers } from "@/features/client/hooks/useNearbyWorkers";
import { fixedServiceCategories } from "@/data/fixtures";
import { useAuth } from "@/core/auth/AuthProvider";
import type { RootStackParamList } from "@/core/navigation/types";
import { Avatar } from "@/shared/components/Avatar";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { EmptyState } from "@/shared/components/EmptyState";
import { IconBadge } from "@/shared/components/IconBadge";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { SkeletonCard } from "@/shared/components/Skeleton";
import { StatusPill } from "@/shared/components/StatusPill";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function ClientHomeScreen() {
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const [search, setSearch] = useState("");

  const { data: workers, isLoading } = useNearbyWorkers();
  const availableWorkers = (workers ?? []).filter((w) => w.available);

  const firstName = user?.user_metadata?.full_name?.split(" ")[0] ?? "Alpha";

  return (
    <Screen contentStyle={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Bonjour {firstName}</Text>
          <Text style={styles.title}>De quoi avez-vous besoin ?</Text>
        </View>
        <Avatar name={user?.user_metadata?.full_name ?? firstName} size={42} />
      </View>

      {/* Location */}
      <Pressable style={({ pressed }) => [styles.locationBox, pressed && styles.pressed]}>
        <Ionicons name="location" color={colors.primary} size={20} />
        <View style={styles.locationCopy}>
          <Text style={styles.locationLabel}>Intervention à</Text>
          <Text style={styles.locationText}>Nongo, Conakry</Text>
        </View>
        <Ionicons name="chevron-forward" color={colors.textTertiary} size={18} />
      </Pressable>

      {/* Search */}
      <Input
        placeholder="Rechercher un service…"
        value={search}
        onChangeText={setSearch}
        style={styles.searchInput}
      />

      {/* Categories */}
      <Text style={[styles.sectionTitle, { marginBottom: spacing.md }]}>Services</Text>
      <View style={styles.categoryGrid}>
        {fixedServiceCategories.map((cat) => (
          <Pressable
            key={cat.id}
            style={({ pressed }) => [styles.categoryCard, pressed && styles.pressed]}
            onPress={() => navigation.navigate("RequestDetails", { categoryId: cat.id })}
          >
            <IconBadge
              name={cat.icon as keyof typeof Ionicons.glyphMap}
              color={colors.primary}
              backgroundColor={colors.primarySubtle}
              size={40}
              iconSize={20}
            />
            <Text style={styles.categoryName}>{cat.name}</Text>
            <Text style={styles.categoryDesc}>{cat.description}</Text>
          </Pressable>
        ))}
      </View>

      {/* Workers */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Disponibles maintenant</Text>
        <StatusPill label={`${availableWorkers.length} en ligne`} variant="success" icon="radio-button-on" />
      </View>

      {isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : availableWorkers.length === 0 ? (
        <EmptyState icon="people-outline" title="Aucun travailleur disponible" description="Réessayez dans quelques minutes." />
      ) : (
        availableWorkers.map((worker) => (
          <Card key={worker.id} variant="elevated" style={styles.workerCard}>
            <View style={styles.workerRow}>
              <Avatar name={worker.name} size={48} />
              <View style={styles.workerCopy}>
                <Text style={styles.workerName}>{worker.name}</Text>
                <Text style={styles.workerMeta}>{worker.trade}</Text>
                <View style={styles.workerMeta2}>
                  <Ionicons name="star" size={12} color="#f59e0b" />
                  <Text style={styles.rating}>{worker.rating}</Text>
                  <Text style={styles.ratingDot}>·</Text>
                  <Ionicons name="location-outline" size={12} color={colors.textTertiary} />
                  <Text style={styles.workerDistance}>{worker.distanceKm} km · {worker.etaMinutes} min</Text>
                </View>
              </View>
              <Text style={styles.workerPrice}>{worker.priceHint}</Text>
            </View>
            <AppButton
              label="Réserver"
              onPress={() => navigation.navigate("RequestDetails", { workerId: worker.id })}
              style={styles.workerButton}
            />
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.xl },
  eyebrow: { ...typography.overline, color: colors.textTertiary, marginBottom: 4 },
  title: { ...typography.h1, color: colors.text },
  locationBox: {
    height: 60,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  locationCopy: { flex: 1 },
  locationLabel: { ...typography.overline, color: colors.textTertiary },
  locationText: { ...typography.bodyMedium, color: colors.text, marginTop: 2 },
  searchInput: { height: 50, marginBottom: spacing.xxl, borderRadius: radii.md },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  sectionTitle: { ...typography.h2, color: colors.text },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: spacing.xxl },
  categoryCard: {
    width: "31%",
    minHeight: 100,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: spacing.sm,
  },
  categoryName: { ...typography.captionStrong, color: colors.text },
  categoryDesc: { ...typography.caption, color: colors.textTertiary },
  workerCard: { marginBottom: 12 },
  workerRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  workerCopy: { flex: 1 },
  workerName: { ...typography.bodyMedium, color: colors.text },
  workerMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  workerMeta2: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  rating: { ...typography.captionStrong, color: colors.text },
  ratingDot: { color: colors.textTertiary },
  workerDistance: { ...typography.caption, color: colors.textTertiary },
  workerPrice: { ...typography.captionStrong, color: colors.text, maxWidth: 90, textAlign: "right" },
  workerButton: { marginTop: spacing.md },
  pressed: { opacity: 0.75 },
});
```

- [ ] **Step 2: Rewrite WorkerHomeScreen.tsx**

```typescript
// src/features/worker/WorkerHomeScreen.tsx
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useIncomingRequests } from "@/features/worker/hooks/useIncomingRequests";
import { useToggleAvailability, useWorkerProfile } from "@/features/worker/hooks/useWorkerProfile";
import type { RootStackParamList } from "@/core/navigation/types";
import { AppButton } from "@/shared/components/AppButton";
import { Card } from "@/shared/components/Card";
import { EmptyState } from "@/shared/components/EmptyState";
import { Screen } from "@/shared/components/Screen";
import { SkeletonCard } from "@/shared/components/Skeleton";
import { StatusPill } from "@/shared/components/StatusPill";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

const URGENCY_VARIANT = {
  "Maintenant": "danger",
  "Aujourd'hui": "warning",
  "Planifié": "neutral",
} as const;

export function WorkerHomeScreen() {
  const navigation = useNavigation<Nav>();
  const { data: profile } = useWorkerProfile();
  const { data: requests, isLoading } = useIncomingRequests();
  const toggle = useToggleAvailability();

  const isAvailable = profile?.is_available ?? false;

  return (
    <Screen contentStyle={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Tableau de bord</Text>
          <Text style={styles.title}>Demandes proches</Text>
        </View>
        <View style={styles.availabilityChip}>
          <Text style={[styles.availLabel, { color: isAvailable ? colors.successText : colors.textSecondary }]}>
            {isAvailable ? "Disponible" : "Hors ligne"}
          </Text>
          <Switch
            value={isAvailable}
            onValueChange={(v) => toggle.mutate(v)}
            trackColor={{ false: colors.borderStrong, true: colors.success }}
            thumbColor={colors.white}
          />
        </View>
      </View>

      {/* Zone info */}
      <Card variant="flat" style={styles.zoneCard} padding={spacing.md}>
        <View style={styles.zoneRow}>
          <Ionicons name="location-outline" size={16} color={colors.primary} />
          <Text style={styles.zoneText}>Ratoma, Conakry</Text>
          <View style={styles.zoneDot} />
          <Ionicons name="radio-button-on" size={14} color={colors.primary} />
          <Text style={styles.zoneText}>{profile?.service_radius_km ?? 8} km</Text>
        </View>
      </Card>

      {/* Request list */}
      <Text style={styles.sectionTitle}>
        {requests?.length ?? 0} demande{(requests?.length ?? 0) !== 1 ? "s" : ""} disponible{(requests?.length ?? 0) !== 1 ? "s" : ""}
      </Text>

      {isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : (requests?.length ?? 0) === 0 ? (
        <EmptyState
          icon="briefcase-outline"
          title="Aucune demande pour l'instant"
          description={isAvailable ? "Nouvelles demandes dans votre zone apparaîtront ici." : "Activez votre disponibilité pour recevoir des demandes."}
        />
      ) : (
        requests!.map((req) => (
          <Card key={req.id} variant="elevated" style={styles.requestCard}>
            <View style={styles.requestHeader}>
              <View style={styles.requestHeaderLeft}>
                <Text style={styles.requestCategory}>{req.category}</Text>
                <Text style={styles.requestTitle}>{req.title}</Text>
              </View>
              <StatusPill
                label={req.urgency}
                variant={URGENCY_VARIANT[req.urgency] ?? "neutral"}
              />
            </View>

            <View style={styles.requestMeta}>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={14} color={colors.textTertiary} />
                <Text style={styles.metaText}>{req.address} · {req.distanceKm} km</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="cash-outline" size={14} color={colors.textTertiary} />
                <Text style={styles.metaText}>{req.budget}</Text>
              </View>
            </View>

            <View style={styles.actions}>
              <AppButton
                label="Accepter"
                onPress={() => navigation.navigate("MissionTracking", { source: "worker" })}
                style={styles.actionBtn}
              />
              <AppButton
                label="Refuser"
                variant="outline"
                onPress={() => {}}
                style={styles.actionBtn}
              />
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: spacing.lg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.xl },
  eyebrow: { ...typography.overline, color: colors.textTertiary, marginBottom: 4 },
  title: { ...typography.h1, color: colors.text },
  availabilityChip: { alignItems: "flex-end", gap: 4 },
  availLabel: { ...typography.captionStrong },
  zoneCard: { flexDirection: "row", marginBottom: spacing.xl },
  zoneRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  zoneDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.borderStrong },
  zoneText: { ...typography.caption, color: colors.textSecondary },
  sectionTitle: { ...typography.h2, color: colors.text, marginBottom: spacing.md },
  requestCard: { marginBottom: spacing.md },
  requestHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: spacing.sm },
  requestHeaderLeft: { flex: 1, marginRight: spacing.sm },
  requestCategory: { ...typography.overline, color: colors.primary, marginBottom: 3 },
  requestTitle: { ...typography.h3, color: colors.text },
  requestMeta: { gap: spacing.xs, marginBottom: spacing.md },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  metaText: { ...typography.caption, color: colors.textSecondary },
  actions: { flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1 },
});
```

- [ ] **Step 3: Update MissionChatScreen.tsx to use useMissionMessages**

Replace the mock messages state with the hook. The screen receives `requestId` from navigation params (add it to `MissionChat` params type).

First, update `src/core/navigation/types.ts`:
```typescript
// in RootStackParamList, update MissionChat:
MissionChat: { source?: "client" | "worker"; requestId?: string } | undefined;
```

Then rewrite the relevant data section of `MissionChatScreen.tsx`:

```typescript
// src/features/messages/MissionChatScreen.tsx
// Replace the top import block and data logic:

import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMissionMessages } from "@/features/messages/hooks/useMissionMessages";
import { useAuth } from "@/core/auth/AuthProvider";
import type { RootStackParamList } from "@/core/navigation/types";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = NativeStackScreenProps<RootStackParamList, "MissionChat">;

export function MissionChatScreen() {
  const route = useRoute<Props["route"]>();
  const { source, requestId } = route.params ?? {};
  const { demoRole, accountType } = useAuth();
  const role = accountType ?? demoRole ?? "client";

  const { data: messages, send } = useMissionMessages(requestId);
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<ScrollView>(null);

  const handleSend = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    send.mutate(text);
  };

  // Keep rest of render logic (bubbles, input bar) unchanged —
  // replace the old `messages` state with the hook data above.
```

> Note: The rest of the JSX rendering logic (bubbles, input bar) stays structurally the same. Only the data source changes from `useState` to the hook.

- [ ] **Step 4: Update ProfileScreen.tsx to use useProfile**

```typescript
// In src/features/profile/ProfileScreen.tsx
// Add at the top of the component:
import { useProfile } from "@/features/profile/hooks/useProfile";

// Inside the component, replace hardcoded data:
const { data: profile } = useProfile();
const displayName = profile?.full_name ?? "—";
const displayPhone = profile?.phone ?? "—";
const displayCity = profile?.city ?? "—";
```

Update all instances of hardcoded "Alpha Diallo", "alpha@walyconnect.com", "+224 6XX XX XX XX" to use `profile` data.

- [ ] **Step 5: Delete src/data/marketplace.ts**

```bash
rm /Users/haussman/devStudio/walyconnect-mobile/src/data/marketplace.ts
```

- [ ] **Step 6: Verify**

```bash
rtk tsc
```

Expected: no errors. If there are errors for remaining `@/data/marketplace` imports, replace them with `@/data/fixtures`.

- [ ] **Step 7: Commit**

```bash
rtk git add -A
rtk git commit -m "feat: wire feature hooks into screens, remove direct fixture imports"
```

---

## Task 10 — Design refresh: WelcomeScreen + remaining screens

**Files:**
- Modify: `src/features/onboarding/WelcomeScreen.tsx`

The Welcome screen gets a stronger visual identity: a top hero area with accent color, clearer value proposition, and role cards that feel premium.

- [ ] **Step 1: Rewrite WelcomeScreen.tsx**

```typescript
// src/features/onboarding/WelcomeScreen.tsx
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { Screen } from "@/shared/components/Screen";
import { useAuth } from "@/core/auth/AuthProvider";
import type { RootStackParamList } from "@/core/navigation/types";
import { colors } from "@/shared/theme/colors";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function WelcomeScreen() {
  const navigation = useNavigation<Nav>();
  const { setDemoRole } = useAuth();

  const enterAs = (role: "client" | "worker") => {
    setDemoRole(role);
  };

  return (
    <Screen contentStyle={styles.screen} scroll={false}>
      {/* Brand */}
      <View style={styles.brandRow}>
        <Image
          source={require("../../../assets/logos/walyConnect_logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Services à domicile,{"\n"}sans friction.</Text>
        <Text style={styles.heroSub}>
          Trouvez un artisan disponible près de vous, suivez son arrivée, validez quand c'est fait.
        </Text>
      </View>

      {/* Role cards */}
      <View style={styles.roles}>
        <RoleCard
          icon="search-outline"
          title="Je cherche un service"
          subtitle="Client · Créer une demande"
          onPress={() => enterAs("client")}
          accent
        />
        <RoleCard
          icon="construct-outline"
          title="Je propose mes services"
          subtitle="Artisan · Recevoir des demandes"
          onPress={() => enterAs("worker")}
        />
      </View>

      {/* Legal note */}
      <Text style={styles.legal}>
        En continuant, vous acceptez les conditions d'utilisation.
      </Text>
    </Screen>
  );
}

function RoleCard({
  icon,
  title,
  subtitle,
  onPress,
  accent,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  accent?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.roleCard,
        accent && styles.roleCardAccent,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
    >
      <View style={[styles.roleIcon, accent && styles.roleIconAccent]}>
        <Ionicons name={icon} size={22} color={accent ? colors.white : colors.primary} />
      </View>
      <View style={styles.roleCopy}>
        <Text style={[styles.roleTitle, accent && styles.roleTitleAccent]}>{title}</Text>
        <Text style={[styles.roleSub, accent && styles.roleSubAccent]}>{subtitle}</Text>
      </View>
      <Ionicons
        name="arrow-forward"
        size={18}
        color={accent ? "rgba(255,255,255,0.7)" : colors.textTertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: spacing.xxl,
    justifyContent: "space-between",
  },
  brandRow: {
    marginBottom: spacing.huge,
  },
  logo: {
    width: 176,
    height: 40,
  },
  hero: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: spacing.xxxl,
  },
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
  roles: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  roleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  roleCardAccent: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    ...shadows.md,
  },
  roleIcon: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.primarySubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  roleIconAccent: {
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  roleCopy: { flex: 1 },
  roleTitle: {
    ...typography.h3,
    color: colors.text,
  },
  roleTitleAccent: {
    color: colors.white,
  },
  roleSub: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 3,
  },
  roleSubAccent: {
    color: "rgba(255,255,255,0.75)",
  },
  legal: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
});
```

- [ ] **Step 2: Verify**

```bash
rtk tsc
```

- [ ] **Step 3: Commit**

```bash
rtk git add src/features/onboarding/WelcomeScreen.tsx
rtk git commit -m "feat: WelcomeScreen design refresh — hero layout, accent role card"
```

---

## Task 11 — Final wiring and cleanup

**Files:**
- Create: `src/shared/components/index.ts` (barrel)
- Verify all imports consistent
- Remove any remaining `@/data/marketplace` or `@/navigation/` references

- [ ] **Step 1: Create shared components barrel**

```typescript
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

- [ ] **Step 2: Scan for dead imports**

```bash
grep -r "@/data/marketplace" /Users/haussman/devStudio/walyconnect-mobile/src --include="*.ts" --include="*.tsx"
grep -r "@/navigation/" /Users/haussman/devStudio/walyconnect-mobile/src --include="*.ts" --include="*.tsx"
```

Fix any remaining occurrences:
- `@/data/marketplace` → `@/data/fixtures`
- `@/navigation/types` → `@/core/navigation/types`

- [ ] **Step 3: Final typecheck**

```bash
rtk tsc
```

Expected: zero errors.

- [ ] **Step 4: Final lint**

```bash
rtk lint
```

Expected: zero errors (warnings acceptable for `any` types in hooks — annotate as `// TODO: type Supabase response`).

- [ ] **Step 5: Start and verify the app runs**

```bash
npm run start
```

Expected: Expo dev server starts, no red-screen errors, WelcomeScreen visible.

- [ ] **Step 6: Commit**

```bash
rtk git add -A
rtk git commit -m "feat: shared component barrel, import cleanup, architecture complete"
```

---

## Self-review

### Spec coverage

| Requirement | Task |
|-------------|------|
| core/ for auth | Task 6, 7 |
| core/ for navigation with guard | Task 6 |
| core/ for query | Task 5 |
| features/ are isolated, no cross-feature imports | Tasks 8, 9 |
| shared/ components are generic | Tasks 3, 4 |
| Error isolation per screen (ErrorBoundary in Screen) | Task 4 |
| Design tokens upgrade (colors, typography, shadows) | Task 2 |
| New components (Avatar, Input, Skeleton, EmptyState) | Task 3 |
| AppButton loading state | Task 4 |
| Card variants + shadows | Task 4 |
| WelcomeScreen design refresh | Task 10 |
| ClientHomeScreen uses hooks + new design | Task 9 |
| WorkerHomeScreen uses hooks + new design | Task 9 |
| Messages uses Realtime-ready hook | Task 8 |
| Profile uses hook | Task 8, 9 |
| Database TypeScript types | Task 1 |

### Architectural invariants to enforce (code review checklist)
- No `import` from `@/features/X` inside `@/features/Y`
- No `import` from `@/data/fixtures` inside a screen (hooks only)
- No `useNavigation<any>()` — always typed with `NativeStackNavigationProp<RootStackParamList>`
- Every new screen wrapped by `Screen` component (provides ErrorBoundary)
- Every hook follows the `hasSupabaseConfig ? supabase call : fixture` pattern
