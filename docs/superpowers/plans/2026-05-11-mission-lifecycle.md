# Mission Lifecycle Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow a client to Cancel, Suspend, or Delete their own service requests, with a 30-minute post-acceptance window enforced in the database, falling back to Reschedule after that window, and no actions on terminal/validated missions.

**Architecture:** All business rules (ownership, state, time window) are enforced by four Supabase RPCs that read a configurable `app_settings` table; the frontend computes a read-only policy object (`useMissionPolicy`) from the mission's `status` + `accepted_at` + fetched settings, then calls the appropriate RPC mutation. Action buttons appear in a fixed bottom bar on `MissionDetailScreen`.

**Tech Stack:** React Native / Expo, TypeScript, TanStack Query, Supabase (Postgres + plpgsql RPCs). Import alias `@/` maps to `src/`.

---

## File Map

| Status | Path |
|--------|------|
| Create | `supabase/migrations/202605110001_mission_lifecycle.sql` |
| Modify | `src/shared/types/database.ts` |
| Modify | `src/data/fixtures.ts` |
| Modify | `src/core/navigation/types.ts` |
| Modify | `src/features/client/hooks/useMissionHistory.ts` |
| Modify | `src/features/client/MissionDetailScreen.tsx` |
| Modify | `src/features/client/MissionHistoryScreen.tsx` |
| Modify | `src/features/client/ClientMissionsScreen.tsx` |
| Create | `src/features/client/hooks/useAppSettings.ts` |
| Create | `src/features/client/hooks/useMissionPolicy.ts` |
| Create | `src/features/client/hooks/useMissionActions.ts` |

---

## Task 1: DB Migration

**Files:**
- Create: `supabase/migrations/202605110001_mission_lifecycle.sql`

- [ ] **Step 1: Write the migration file**

```sql
-- supabase/migrations/202605110001_mission_lifecycle.sql

-- ── 1. app_settings table ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS app_settings (
  key         text        PRIMARY KEY,
  value       jsonb       NOT NULL,
  description text
);

INSERT INTO app_settings (key, value, description) VALUES
  ('cancellation_window_minutes', '30',
   'Minutes après acceptation pendant lesquelles le client peut annuler/supprimer'),
  ('reschedule_min_notice_hours', '2',
   'Préavis minimum en heures pour une reprogrammation')
ON CONFLICT (key) DO NOTHING;

-- Only authenticated users can read; only service_role can write
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "app_settings_read" ON app_settings
  FOR SELECT TO authenticated USING (true);

-- ── 2. paused state in mission status enum ─────────────────────────────────
ALTER TYPE service_request_status ADD VALUE IF NOT EXISTS 'paused' AFTER 'proposed';

-- ── 3. accepted_at + deleted_at columns ────────────────────────────────────
ALTER TABLE service_requests
  ADD COLUMN IF NOT EXISTS accepted_at  timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at   timestamptz;

-- ── 4. Trigger: set accepted_at when status transitions to accepted ─────────
CREATE OR REPLACE FUNCTION _set_accepted_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'accepted' AND (OLD.status IS DISTINCT FROM 'accepted') THEN
    NEW.accepted_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_accepted_at ON service_requests;
CREATE TRIGGER trg_set_accepted_at
  BEFORE UPDATE ON service_requests
  FOR EACH ROW EXECUTE FUNCTION _set_accepted_at();

-- ── 5. RPC: cancel_service_request ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION cancel_service_request(p_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_req        service_requests%ROWTYPE;
  v_window     int;
  v_post_acc   text[] := ARRAY['accepted','en_route','arrived','in_progress'];
  v_terminal   text[] := ARRAY['client_confirmed','closed','cancelled','disputed','worker_done'];
BEGIN
  SELECT * INTO v_req FROM service_requests
    WHERE id = p_request_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable.'; END IF;
  IF v_req.client_id != auth.uid() THEN RAISE EXCEPTION 'Accès refusé.'; END IF;
  IF v_req.status = ANY(v_terminal) THEN
    RAISE EXCEPTION 'Cette demande ne peut plus être annulée.';
  END IF;
  IF v_req.status = ANY(v_post_acc) THEN
    SELECT (value#>>'{}')::int INTO v_window FROM app_settings
      WHERE key = 'cancellation_window_minutes';
    v_window := COALESCE(v_window, 30);
    IF v_req.accepted_at IS NULL OR
       now() > v_req.accepted_at + (v_window || ' minutes')::interval THEN
      RAISE EXCEPTION 'Délai d''annulation dépassé. Reprogrammez la mission.';
    END IF;
  END IF;
  UPDATE service_requests SET status = 'cancelled', updated_at = now()
    WHERE id = p_request_id;
END;
$$;

-- ── 6. RPC: suspend_service_request ────────────────────────────────────────
CREATE OR REPLACE FUNCTION suspend_service_request(p_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_req       service_requests%ROWTYPE;
  v_suspendable text[] := ARRAY['searching','proposed'];
  v_terminal    text[] := ARRAY['client_confirmed','closed','cancelled','disputed','worker_done'];
BEGIN
  SELECT * INTO v_req FROM service_requests
    WHERE id = p_request_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable.'; END IF;
  IF v_req.client_id != auth.uid() THEN RAISE EXCEPTION 'Accès refusé.'; END IF;
  IF v_req.status = ANY(v_terminal) THEN
    RAISE EXCEPTION 'Cette demande ne peut plus être suspendue.';
  END IF;
  IF NOT (v_req.status = ANY(v_suspendable)) THEN
    RAISE EXCEPTION 'Suspension impossible une fois un travailleur assigné.';
  END IF;
  UPDATE service_requests SET status = 'paused', updated_at = now()
    WHERE id = p_request_id;
END;
$$;

-- ── 7. RPC: delete_service_request (soft-delete) ───────────────────────────
CREATE OR REPLACE FUNCTION delete_service_request(p_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_req       service_requests%ROWTYPE;
  v_window    int;
  v_post_acc  text[] := ARRAY['accepted','en_route','arrived','in_progress'];
  v_terminal  text[] := ARRAY['client_confirmed','closed','disputed','worker_done'];
BEGIN
  SELECT * INTO v_req FROM service_requests
    WHERE id = p_request_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable.'; END IF;
  IF v_req.client_id != auth.uid() THEN RAISE EXCEPTION 'Accès refusé.'; END IF;
  IF v_req.status = ANY(v_terminal) THEN
    RAISE EXCEPTION 'Cette demande ne peut pas être supprimée.';
  END IF;
  IF v_req.status = ANY(v_post_acc) THEN
    SELECT (value#>>'{}')::int INTO v_window FROM app_settings
      WHERE key = 'cancellation_window_minutes';
    v_window := COALESCE(v_window, 30);
    IF v_req.accepted_at IS NULL OR
       now() > v_req.accepted_at + (v_window || ' minutes')::interval THEN
      RAISE EXCEPTION 'Délai de suppression dépassé. Reprogrammez la mission.';
    END IF;
  END IF;
  UPDATE service_requests
    SET deleted_at = now(), status = 'cancelled', updated_at = now()
    WHERE id = p_request_id;
END;
$$;

-- ── 8. RPC: reschedule_service_request ─────────────────────────────────────
CREATE OR REPLACE FUNCTION reschedule_service_request(
  p_request_id uuid,
  p_new_date   timestamptz
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_req       service_requests%ROWTYPE;
  v_min_hours int;
  v_terminal  text[] := ARRAY['client_confirmed','closed','cancelled','disputed'];
BEGIN
  SELECT * INTO v_req FROM service_requests
    WHERE id = p_request_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable.'; END IF;
  IF v_req.client_id != auth.uid() THEN RAISE EXCEPTION 'Accès refusé.'; END IF;
  IF v_req.status = ANY(v_terminal) THEN
    RAISE EXCEPTION 'Cette demande ne peut plus être reprogrammée.';
  END IF;
  SELECT (value#>>'{}')::int INTO v_min_hours FROM app_settings
    WHERE key = 'reschedule_min_notice_hours';
  v_min_hours := COALESCE(v_min_hours, 2);
  IF p_new_date < now() + (v_min_hours || ' hours')::interval THEN
    RAISE EXCEPTION 'La nouvelle date doit être dans au moins % heure(s).', v_min_hours;
  END IF;
  UPDATE service_requests
    SET scheduled_for = p_new_date, urgency = 'scheduled', updated_at = now()
    WHERE id = p_request_id;
END;
$$;
```

- [ ] **Step 2: Apply the migration**

```bash
supabase db push
# or for local dev:
supabase migration up
```

Expected: migration applied without errors. Verify in Supabase dashboard → Table Editor → `app_settings` exists with 2 rows.

- [ ] **Step 3: Commit**

```bash
rtk git add supabase/migrations/202605110001_mission_lifecycle.sql
rtk git commit -m "feat(db): app_settings, accepted_at, paused state, lifecycle RPCs"
```

---

## Task 2: TypeScript types

**Files:**
- Modify: `src/shared/types/database.ts`
- Modify: `src/data/fixtures.ts`
- Modify: `src/core/navigation/types.ts`

- [ ] **Step 1: Add `paused` to `ServiceRequestStatus` and update `ServiceRequest` in `database.ts`**

In `src/shared/types/database.ts`, replace the `ServiceRequestStatus` type and `ServiceRequest` type:

```typescript
export type ServiceRequestStatus =
  | "draft"
  | "searching"
  | "paused"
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
```

Also add `AppSetting` type after the existing types:

```typescript
export type AppSetting = {
  key: string;
  value: unknown;
  description: string | null;
};
```

In the `ServiceRequest` type, add two fields after `closed_at`:

```typescript
  accepted_at: string | null;
  deleted_at: string | null;
```

- [ ] **Step 2: Add `acceptedAt` to `MissionSummary` in `fixtures.ts`**

In `src/data/fixtures.ts`, update the type definition:

```typescript
export type MissionSummary = {
  id: string;
  title: string;
  category: string;
  categoryIcon: string;
  address: string;
  date: string;
  status: string;
  workerName?: string;
  acceptedAt?: string;   // ISO timestamp, present when status reached 'accepted'
};
```

- [ ] **Step 3: Add `acceptedAt` to `MissionDetail` route params in `types.ts`**

In `src/core/navigation/types.ts`, update the `MissionDetail` entry:

```typescript
  MissionDetail: {
    missionId: string;
    title: string;
    category: string;
    categoryIcon: string;
    address: string;
    date: string;
    status: string;
    workerName?: string;
    acceptedAt?: string;
  };
```

- [ ] **Step 4: Typecheck**

```bash
rtk tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
rtk git add src/shared/types/database.ts src/data/fixtures.ts src/core/navigation/types.ts
rtk git commit -m "feat(types): paused status, accepted_at, acceptedAt in MissionSummary/params"
```

---

## Task 3: `paused` in STATUS_DISPLAY + update `useMissionHistory`

**Files:**
- Modify: `src/features/client/MissionDetailScreen.tsx`
- Modify: `src/features/client/MissionHistoryScreen.tsx`
- Modify: `src/features/client/ClientMissionsScreen.tsx`
- Modify: `src/features/client/hooks/useMissionHistory.ts`

- [ ] **Step 1: Add `paused` to `STATUS_DISPLAY` in all three screens**

In each of the three files, locate the `STATUS_DISPLAY` constant and add the `paused` entry. Add it after the `proposed` line:

```typescript
  paused:           { label: "Suspendu",   variant: "warning"  },
```

The three files currently have entries in this order: `draft, searching, proposed, accepted, ...`. Add `paused` after `proposed` in all three.

- [ ] **Step 2: Update `useMissionHistory` to fetch and return `accepted_at`**

Replace the entire file `src/features/client/hooks/useMissionHistory.ts`:

```typescript
import { useQuery } from "@tanstack/react-query";
import { fixedMissionHistory, type MissionSummary } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useMissionHistory() {
  const { user } = useAuth();

  return useQuery<MissionSummary[]>({
    queryKey: ["missionHistory", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return fixedMissionHistory;

      const { data, error } = await supabase
        .from("service_requests")
        .select("id, title, address, status, created_at, accepted_at, category:service_categories(name, icon)")
        .eq("client_id", user.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;

      return (data ?? []).map((r: Record<string, unknown>) => {
        const cat = r.category as Record<string, string> | null;
        return {
          id: r.id as string,
          title: r.title as string,
          category: cat?.name ?? "Service",
          categoryIcon: (cat?.icon ?? "briefcase-outline") + "-outline",
          address: r.address as string,
          date: new Date(r.created_at as string).toLocaleDateString("fr-FR"),
          status: r.status as string,
          acceptedAt: (r.accepted_at as string | null) ?? undefined,
        } satisfies MissionSummary;
      });
    },
    staleTime: 30_000,
  });
}
```

Key changes: added `accepted_at` to the select, `.is("deleted_at", null)` to hide soft-deleted missions, and `acceptedAt` in the returned object.

- [ ] **Step 3: Typecheck**

```bash
rtk tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
rtk git add src/features/client/MissionDetailScreen.tsx \
  src/features/client/MissionHistoryScreen.tsx \
  src/features/client/ClientMissionsScreen.tsx \
  src/features/client/hooks/useMissionHistory.ts
rtk git commit -m "feat(ui): paused status display, accepted_at in mission history"
```

---

## Task 4: `useAppSettings` hook

**Files:**
- Create: `src/features/client/hooks/useAppSettings.ts`

- [ ] **Step 1: Create the hook**

```typescript
// src/features/client/hooks/useAppSettings.ts
import { useQuery } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export type AppSettings = {
  cancellation_window_minutes: number;
  reschedule_min_notice_hours: number;
};

const DEFAULTS: AppSettings = {
  cancellation_window_minutes: 30,
  reschedule_min_notice_hours: 2,
};

export function useAppSettings() {
  return useQuery<AppSettings>({
    queryKey: ["appSettings"],
    queryFn: async () => {
      if (!hasSupabaseConfig || !supabase) return DEFAULTS;
      const { data, error } = await supabase
        .from("app_settings")
        .select("key, value");
      if (error || !data) return DEFAULTS;
      const result = { ...DEFAULTS };
      for (const row of data) {
        const num = Number(row.value);
        if (!Number.isNaN(num) && row.key in result) {
          (result as Record<string, number>)[row.key] = num;
        }
      }
      return result;
    },
    staleTime: 5 * 60 * 1000,
  });
}
```

- [ ] **Step 2: Verify manually**

The hook returns `{ cancellation_window_minutes: 30, reschedule_min_notice_hours: 2 }` in demo mode (no Supabase). In connected mode, values come from DB.

- [ ] **Step 3: Typecheck**

```bash
rtk tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
rtk git add src/features/client/hooks/useAppSettings.ts
rtk git commit -m "feat(hook): useAppSettings — configurable values from DB with fallback"
```

---

## Task 5: `useMissionPolicy` hook

**Files:**
- Create: `src/features/client/hooks/useMissionPolicy.ts`

- [ ] **Step 1: Create the hook**

```typescript
// src/features/client/hooks/useMissionPolicy.ts
import { useAppSettings } from "./useAppSettings";

export type MissionPolicy = {
  canCancel: boolean;
  canSuspend: boolean;
  canDelete: boolean;
  mustReschedule: boolean;
  isTerminal: boolean;
  minutesLeftInWindow: number | null;
};

const TERMINAL   = new Set(["client_confirmed", "closed", "cancelled", "disputed"]);
const POST_ACC   = new Set(["accepted", "en_route", "arrived", "in_progress"]);
const SUSPENDABLE = new Set(["searching", "proposed"]);
const NO_ACTION  = new Set(["worker_done", ...TERMINAL]);

export function useMissionPolicy(
  status: string,
  acceptedAt: string | null | undefined,
): MissionPolicy {
  const { data: settings } = useAppSettings();
  const windowMinutes = settings?.cancellation_window_minutes ?? 30;

  if (NO_ACTION.has(status)) {
    return {
      canCancel: false, canSuspend: false, canDelete: false,
      mustReschedule: false, isTerminal: true, minutesLeftInWindow: null,
    };
  }

  const isPostAcc = POST_ACC.has(status);
  let withinWindow = !isPostAcc; // before acceptance = always within window
  let minutesLeftInWindow: number | null = null;

  if (isPostAcc && acceptedAt) {
    const elapsedMin = (Date.now() - new Date(acceptedAt).getTime()) / 60_000;
    minutesLeftInWindow = Math.max(0, Math.round(windowMinutes - elapsedMin));
    withinWindow = elapsedMin <= windowMinutes;
  }

  const mustReschedule = isPostAcc && !withinWindow;

  return {
    canCancel: withinWindow,
    canSuspend: withinWindow && SUSPENDABLE.has(status),
    canDelete: withinWindow,
    mustReschedule,
    isTerminal: false,
    minutesLeftInWindow: isPostAcc ? minutesLeftInWindow : null,
  };
}
```

- [ ] **Step 2: Verify logic manually**

Check these scenarios against the expected output:

| status | acceptedAt | Expected |
|--------|-----------|----------|
| `searching` | null | canCancel✓ canSuspend✓ canDelete✓ mustReschedule✗ |
| `accepted` | 10 min ago | canCancel✓ canSuspend✗ canDelete✓ mustReschedule✗ minutesLeft≈20 |
| `en_route` | 35 min ago | canCancel✗ canSuspend✗ canDelete✗ mustReschedule✓ |
| `client_confirmed` | any | isTerminal✓ all false |
| `worker_done` | any | isTerminal✓ all false |

- [ ] **Step 3: Typecheck**

```bash
rtk tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
rtk git add src/features/client/hooks/useMissionPolicy.ts
rtk git commit -m "feat(hook): useMissionPolicy — cancellation window enforcement"
```

---

## Task 6: `useMissionActions` hook

**Files:**
- Create: `src/features/client/hooks/useMissionActions.ts`

- [ ] **Step 1: Create the hook**

```typescript
// src/features/client/hooks/useMissionActions.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

function rpcOrThrow(name: string, params: Record<string, unknown>) {
  if (!hasSupabaseConfig || !supabase) {
    throw new Error("Mode démo — action non disponible sans connexion.");
  }
  return supabase.rpc(name, params).then(({ error }) => {
    if (error) throw new Error(error.message);
  });
}

export function useMissionActions(missionId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["missionHistory"] });
  };

  const cancel = useMutation({
    mutationFn: () => rpcOrThrow("cancel_service_request", { p_request_id: missionId }),
    onSuccess: invalidate,
  });

  const suspend = useMutation({
    mutationFn: () => rpcOrThrow("suspend_service_request", { p_request_id: missionId }),
    onSuccess: invalidate,
  });

  const deleteMission = useMutation({
    mutationFn: () => rpcOrThrow("delete_service_request", { p_request_id: missionId }),
    onSuccess: invalidate,
  });

  const reschedule = useMutation({
    mutationFn: (newDate: string) =>
      rpcOrThrow("reschedule_service_request", {
        p_request_id: missionId,
        p_new_date: newDate,
      }),
    onSuccess: invalidate,
  });

  return { cancel, suspend, deleteMission, reschedule };
}
```

- [ ] **Step 2: Typecheck**

```bash
rtk tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
rtk git add src/features/client/hooks/useMissionActions.ts
rtk git commit -m "feat(hook): useMissionActions — RPC mutations for mission lifecycle"
```

---

## Task 7: `MissionDetailScreen` — action bar + reschedule modal

**Files:**
- Modify: `src/features/client/MissionDetailScreen.tsx`

This replaces the entire file. Key additions:
- `useSafeAreaInsets` for bottom padding
- `useMissionPolicy` + `useMissionActions`
- Fixed action bar at the bottom
- Reschedule modal (date + hour input)
- `Alert` confirmation dialogs for destructive actions
- `params.acceptedAt` consumed

- [ ] **Step 1: Replace `MissionDetailScreen.tsx`**

```typescript
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import { useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { RootStackParamList } from "@/core/navigation/types";
import { BackButton } from "@/shared/components/BackButton";
import { AppButton } from "@/shared/components/AppButton";
import { Input } from "@/shared/components/Input";
import { Screen } from "@/shared/components/Screen";
import { StatusPill } from "@/shared/components/StatusPill";
import { useMissionPolicy } from "@/features/client/hooks/useMissionPolicy";
import { useMissionActions } from "@/features/client/hooks/useMissionActions";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Route = RouteProp<RootStackParamList, "MissionDetail">;

type PillVariant = "active" | "success" | "warning" | "neutral" | "danger";

const STATUS_DISPLAY: Record<string, { label: string; variant: PillVariant }> = {
  draft:            { label: "Brouillon",  variant: "neutral"  },
  searching:        { label: "Envoyée",    variant: "active"   },
  paused:           { label: "Suspendu",   variant: "warning"  },
  proposed:         { label: "Proposé",    variant: "neutral"  },
  accepted:         { label: "Accepté",    variant: "active"   },
  en_route:         { label: "En route",   variant: "active"   },
  arrived:          { label: "Arrivé",     variant: "active"   },
  in_progress:      { label: "En cours",   variant: "active"   },
  worker_done:      { label: "Terminé",    variant: "warning"  },
  client_confirmed: { label: "Validé",     variant: "success"  },
  closed:           { label: "Fermé",      variant: "success"  },
  cancelled:        { label: "Annulé",     variant: "danger"   },
  disputed:         { label: "Litige",     variant: "danger"   },
};

const TIMELINE = [
  { key: "searching",        label: "Demande envoyée"     },
  { key: "accepted",         label: "Travailleur assigné" },
  { key: "in_progress",      label: "En cours"            },
  { key: "client_confirmed", label: "Terminé"             },
];

const STATUS_INDEX: Record<string, number> = {
  draft: -1, searching: 0, proposed: 0, paused: 0,
  accepted: 1, en_route: 1, arrived: 1,
  in_progress: 2, worker_done: 2,
  client_confirmed: 3, closed: 3,
  cancelled: -2, disputed: -2,
};

function stepState(index: number, status: string): "done" | "active" | "pending" {
  const current = STATUS_INDEX[status] ?? 0;
  if (current < 0) return "pending";
  if (index < current) return "done";
  if (index === current) return "active";
  return "pending";
}

// Parse "DD/MM/YYYY HH" into an ISO timestamptz string
function parseRescheduleDate(dateStr: string, hour: number): string | null {
  const parts = dateStr.split("/");
  if (parts.length !== 3) return null;
  const [day, month, year] = parts.map(Number);
  if (!day || !month || !year || year < 2024) return null;
  const d = new Date(year, month - 1, day, hour, 0, 0, 0);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function MissionDetailScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const policy = useMissionPolicy(params.status, params.acceptedAt);
  const actions = useMissionActions(params.missionId);

  const [rescheduleVisible, setRescheduleVisible] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleHour, setRescheduleHour] = useState(9);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const display = STATUS_DISPLAY[params.status] ?? { label: params.status, variant: "neutral" as PillVariant };

  const detailRows = [
    { icon: "calendar-outline" as const, label: "Date", value: params.date },
    { icon: "location-outline" as const, label: "Adresse", value: params.address },
    { icon: "grid-outline" as const, label: "Catégorie", value: params.category },
  ];

  function handleCancel() {
    Alert.alert(
      "Annuler la demande ?",
      "Cette action est irréversible. La demande sera marquée comme annulée.",
      [
        { text: "Retour", style: "cancel" },
        {
          text: "Annuler la demande",
          style: "destructive",
          onPress: () =>
            actions.cancel.mutate(undefined, {
              onSuccess: () => navigation.goBack(),
              onError: (e) => Alert.alert("Erreur", e.message),
            }),
        },
      ],
    );
  }

  function handleSuspend() {
    Alert.alert(
      "Suspendre la demande ?",
      "La recherche de prestataire sera mise en pause. Vous pourrez la reprendre plus tard.",
      [
        { text: "Retour", style: "cancel" },
        {
          text: "Suspendre",
          onPress: () =>
            actions.suspend.mutate(undefined, {
              onSuccess: () => navigation.goBack(),
              onError: (e) => Alert.alert("Erreur", e.message),
            }),
        },
      ],
    );
  }

  function handleDelete() {
    Alert.alert(
      "Supprimer la demande ?",
      "La demande sera définitivement retirée de votre historique.",
      [
        { text: "Retour", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () =>
            actions.deleteMission.mutate(undefined, {
              onSuccess: () => navigation.goBack(),
              onError: (e) => Alert.alert("Erreur", e.message),
            }),
        },
      ],
    );
  }

  function submitReschedule() {
    setRescheduleError(null);
    const iso = parseRescheduleDate(rescheduleDate, rescheduleHour);
    if (!iso) {
      setRescheduleError("Format invalide. Utilisez JJ/MM/AAAA.");
      return;
    }
    actions.reschedule.mutate(iso, {
      onSuccess: () => {
        setRescheduleVisible(false);
        navigation.goBack();
      },
      onError: (e) => setRescheduleError(e.message),
    });
  }

  const anyPending =
    actions.cancel.isPending ||
    actions.suspend.isPending ||
    actions.deleteMission.isPending;

  const showActionBar = !policy.isTerminal;

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header fixe ───────────────────────────── */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <BackButton onPress={() => navigation.goBack()} />
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {params.title}
          </Text>
          <Text style={[styles.headerSub, { color: colors.textTertiary }]} numberOfLines={1}>
            {params.category}
          </Text>
        </View>
        <StatusPill label={display.label} variant={display.variant} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          showActionBar && { paddingBottom: spacing.xxl + 80 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Identité ─── */}
        <View style={styles.section}>
          <View style={styles.missionIdentity}>
            <View style={[styles.iconWrap, { backgroundColor: colors.primarySubtle }]}>
              <Ionicons
                name={params.categoryIcon as keyof typeof Ionicons.glyphMap}
                size={28}
                color={colors.primary}
              />
            </View>
            <View style={styles.missionCopy}>
              <Text style={[styles.missionTitle, { color: colors.text }]}>{params.title}</Text>
              <Text style={[styles.missionCategory, { color: colors.textSecondary }]}>{params.category}</Text>
            </View>
          </View>
        </View>

        {/* ── Détails ─── */}
        <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>Détails</Text>
          {detailRows.map((row, i) => (
            <View
              key={row.label}
              style={[
                styles.detailRow,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
              ]}
            >
              <Ionicons name={row.icon} size={16} color={colors.primary} />
              <Text style={[styles.detailLabel, { color: colors.text }]}>{row.label}</Text>
              <Text style={[styles.detailValue, { color: colors.textSecondary }]}>{row.value}</Text>
            </View>
          ))}
        </View>

        {/* ── Travailleur ─── */}
        {params.workerName ? (
          <>
            <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>Travailleur</Text>
              <View style={styles.workerRow}>
                <View style={[styles.workerAvatar, { backgroundColor: colors.primarySubtle }]}>
                  <Ionicons name="person" size={18} color={colors.primary} />
                </View>
                <Text style={[styles.workerName, { color: colors.text }]}>{params.workerName}</Text>
              </View>
            </View>
          </>
        ) : null}

        {/* ── Suivi ─── */}
        <View style={[styles.sectionDivider, { backgroundColor: colors.surfaceAlt }]} />
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>Suivi</Text>
          {TIMELINE.map((step, index) => {
            const state = stepState(index, params.status);
            const isLast = index === TIMELINE.length - 1;
            return (
              <View key={step.key} style={styles.timelineItem}>
                <View style={styles.timelineIndicator}>
                  <View style={[
                    styles.timelineDot,
                    { borderColor: colors.borderStrong, backgroundColor: colors.surface },
                    state === "done" && { backgroundColor: colors.primary, borderColor: colors.primary },
                    state === "active" && { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
                  ]} />
                  {!isLast && (
                    <View style={[
                      styles.timelineConnector,
                      { backgroundColor: colors.border },
                      state === "done" && { backgroundColor: colors.primary },
                    ]} />
                  )}
                </View>
                <Text style={[
                  styles.timelineLabel,
                  { color: colors.textTertiary },
                  state === "done" && { color: colors.textSecondary },
                  state === "active" && { color: colors.text },
                ]}>
                  {step.label}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* ── Action bar fixe ─────────────────────────── */}
      {showActionBar && (
        <View style={[
          styles.actionBar,
          {
            borderTopColor: colors.border,
            backgroundColor: colors.background,
            paddingBottom: Math.max(spacing.lg, insets.bottom),
          },
        ]}>
          {policy.minutesLeftInWindow !== null && policy.minutesLeftInWindow > 0 && (
            <Text style={[styles.windowHint, { color: colors.textSecondary }]}>
              Annulation possible encore {policy.minutesLeftInWindow} min
            </Text>
          )}
          {policy.mustReschedule ? (
            <>
              <Text style={[styles.windowExpired, { color: colors.textTertiary }]}>
                Délai d'annulation dépassé
              </Text>
              <AppButton
                label="Reprogrammer"
                onPress={() => setRescheduleVisible(true)}
                loading={actions.reschedule.isPending}
              />
            </>
          ) : (
            <View style={styles.actionRow}>
              {policy.canSuspend && (
                <AppButton
                  label="Suspendre"
                  variant="outline"
                  size="small"
                  style={styles.actionBtn}
                  onPress={handleSuspend}
                  loading={actions.suspend.isPending}
                  disabled={anyPending}
                />
              )}
              {policy.canCancel && (
                <AppButton
                  label="Annuler"
                  variant="outline"
                  size="small"
                  style={styles.actionBtn}
                  onPress={handleCancel}
                  loading={actions.cancel.isPending}
                  disabled={anyPending}
                />
              )}
              {policy.canDelete && (
                <AppButton
                  label="Supprimer"
                  variant="ghostDanger"
                  size="small"
                  style={styles.actionBtn}
                  onPress={handleDelete}
                  loading={actions.deleteMission.isPending}
                  disabled={anyPending}
                />
              )}
            </View>
          )}
        </View>
      )}

      {/* ── Reschedule modal ─────────────────────────── */}
      <Modal visible={rescheduleVisible} transparent animationType="slide">
        <Pressable
          style={styles.backdrop}
          onPress={() => setRescheduleVisible(false)}
        />
        <View style={[
          styles.sheet,
          {
            backgroundColor: colors.background,
            paddingBottom: Math.max(spacing.lg, insets.bottom),
          },
        ]}>
          <View style={styles.sheetHandle} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>Reprogrammer</Text>
          <Text style={[styles.sheetSub, { color: colors.textSecondary }]}>
            Choisissez une nouvelle date et heure d'intervention.
          </Text>
          <Input
            label="Date (JJ/MM/AAAA)"
            leftIcon="calendar-outline"
            value={rescheduleDate}
            onChangeText={setRescheduleDate}
            placeholder="Ex : 25/06/2026"
            keyboardType="numeric"
          />
          <View style={styles.hourRow}>
            <Text style={[styles.hourLabel, { color: colors.textTertiary }]}>Heure</Text>
            <View style={styles.hourControls}>
              <Pressable
                onPress={() => setRescheduleHour((h) => Math.max(6, h - 1))}
                style={[styles.hourBtn, { backgroundColor: colors.surfaceAlt }]}
              >
                <Ionicons name="remove" size={18} color={colors.text} />
              </Pressable>
              <Text style={[styles.hourValue, { color: colors.text }]}>
                {rescheduleHour}:00
              </Text>
              <Pressable
                onPress={() => setRescheduleHour((h) => Math.min(22, h + 1))}
                style={[styles.hourBtn, { backgroundColor: colors.surfaceAlt }]}
              >
                <Ionicons name="add" size={18} color={colors.text} />
              </Pressable>
            </View>
          </View>
          {rescheduleError ? (
            <Text style={[styles.errorText, { color: colors.danger }]}>{rescheduleError}</Text>
          ) : null}
          <AppButton
            label="Confirmer la reprogrammation"
            onPress={submitReschedule}
            loading={actions.reschedule.isPending}
            style={styles.sheetCta}
          />
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCenter: { flex: 1 },
  headerTitle: { ...typography.h3 },
  headerSub: { ...typography.caption, marginTop: 1 },

  sectionDivider: { height: 8 },
  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md },
  sectionLabel: { ...typography.overline, textTransform: "uppercase", marginBottom: spacing.md },

  missionIdentity: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  iconWrap: {
    width: 56, height: 56, borderRadius: radii.md,
    alignItems: "center", justifyContent: "center",
  },
  missionCopy: { flex: 1 },
  missionTitle: { ...typography.h3 },
  missionCategory: { ...typography.caption, marginTop: spacing.xs },

  detailRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  detailLabel: { flex: 1, ...typography.bodyMedium },
  detailValue: { ...typography.label },

  workerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  workerAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  workerName: { ...typography.bodyMedium },

  timelineItem: { flexDirection: "row", gap: spacing.md, alignItems: "stretch" },
  timelineIndicator: { alignItems: "center", width: 12 },
  timelineDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  timelineConnector: {
    width: 2, minHeight: spacing.xl, flex: 1,
    marginTop: spacing.xs, marginBottom: spacing.xs,
  },
  timelineLabel: { ...typography.label, flex: 1, paddingBottom: spacing.lg },

  // Action bar
  actionBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  actionRow: { flexDirection: "row", gap: spacing.sm },
  actionBtn: { flex: 1 },
  windowHint: { ...typography.caption, textAlign: "center" },
  windowExpired: { ...typography.caption, textAlign: "center", marginBottom: spacing.xs },

  // Reschedule modal
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    gap: spacing.md,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    ...shadows.lg,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 36, height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(0,0,0,0.15)",
    marginBottom: spacing.sm,
  },
  sheetTitle: { ...typography.h2 },
  sheetSub: { ...typography.body, marginTop: -spacing.xs },
  sheetCta: { marginTop: spacing.sm },
  hourRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
  },
  hourLabel: { ...typography.label },
  hourControls: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  hourBtn: {
    width: 36, height: 36,
    borderRadius: radii.sm,
    alignItems: "center", justifyContent: "center",
  },
  hourValue: { ...typography.h3, minWidth: 48, textAlign: "center" },
  errorText: { ...typography.caption },
});
```

- [ ] **Step 2: Typecheck**

```bash
rtk tsc --noEmit
```

Expected: no errors. If `shadows.lg` is missing, check `src/shared/theme/shadows.ts` and use the available key (`shadows.md` or `shadows.sm`).

- [ ] **Step 3: Commit**

```bash
rtk git add src/features/client/MissionDetailScreen.tsx
rtk git commit -m "feat(ui): MissionDetailScreen action bar — cancel/suspend/delete/reschedule"
```

---

## Task 8: Wire `acceptedAt` through navigation callsites

**Files:**
- Modify: `src/features/client/MissionHistoryScreen.tsx`
- Modify: `src/features/client/ClientMissionsScreen.tsx`

Both screens call `navigation.navigate("MissionDetail", {...})`. They need to pass `acceptedAt: mission.acceptedAt`.

- [ ] **Step 1: Update `MissionHistoryScreen`**

Find the `navigation.navigate("MissionDetail", { ... })` call in `MissionHistoryScreen.tsx` and add `acceptedAt`:

```typescript
navigation.navigate("MissionDetail", {
  missionId: mission.id,
  title: mission.title,
  category: mission.category,
  categoryIcon: mission.categoryIcon,
  address: mission.address,
  date: mission.date,
  status: mission.status,
  workerName: mission.workerName,
  acceptedAt: mission.acceptedAt,   // ADD THIS LINE
})
```

- [ ] **Step 2: Update `ClientMissionsScreen`**

Find the `navigation.navigate("MissionDetail", { ... })` call in `ClientMissionsScreen.tsx` and add `acceptedAt`:

```typescript
navigation.navigate("MissionDetail", {
  missionId: mission.id,
  title: mission.title,
  category: mission.category,
  categoryIcon: mission.categoryIcon,
  address: mission.address,
  date: mission.date,
  status: mission.status,
  workerName: mission.workerName,
  acceptedAt: mission.acceptedAt,   // ADD THIS LINE
})
```

- [ ] **Step 3: Typecheck**

```bash
rtk tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
rtk git add src/features/client/MissionHistoryScreen.tsx \
  src/features/client/ClientMissionsScreen.tsx
rtk git commit -m "feat(nav): pass acceptedAt to MissionDetail from history screens"
```

---

## Manual Verification Checklist

After all tasks are complete, test these scenarios:

- [ ] Open a mission with status `searching` → three buttons visible: Suspendre, Annuler, Supprimer
- [ ] Tap "Suspendre" → confirmation dialog → confirm → navigates back → mission shows "Suspendu" badge
- [ ] Open a mission with status `accepted` (accepted < 30 min ago) → two buttons: Annuler, Supprimer + countdown text "Annulation possible encore X min"
- [ ] Open a mission with status `en_route` (accepted > 30 min ago) → action bar shows "Délai d'annulation dépassé" + "Reprogrammer" button
- [ ] Tap "Reprogrammer" → modal opens → enter date "30/06/2026" + select hour → confirm → navigates back
- [ ] Open a mission with status `client_confirmed` → no action bar visible
- [ ] Open a mission with status `worker_done` → no action bar visible
- [ ] Deleted mission → disappears from `MissionHistory` list (filtered by `deleted_at IS NULL`)
- [ ] Change `cancellation_window_minutes` to `5` in `app_settings` table → 5-min window enforced without code change
