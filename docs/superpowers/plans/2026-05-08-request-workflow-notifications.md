# Request Workflow & Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implémenter les deux workflows de mise en relation client→travailleur (demande directe et broadcast) et remplacer l'écran de notifications mock par une version fonctionnelle avec Supabase Realtime, swipe-to-delete, et actions bulk.

**Architecture:** Des triggers Postgres gèrent la distribution des assignments et la création de notifications à l'INSERT sur `service_requests` et à l'UPDATE sur `request_assignments`. Une table `notifications` centralise toutes les alertes par utilisateur. L'app React Native s'abonne via Supabase Realtime pour les notifications temps réel. Une Edge Function gère les push notifications Expo pour les alertes en arrière-plan.

**Tech Stack:** Supabase (Postgres triggers, Realtime, Edge Functions, pg_net), TanStack Query, `react-native-gesture-handler` (Swipeable déjà inclus avec Expo), Expo Notifications.

---

## Cartographie des fichiers

| Fichier | Action | Responsabilité |
|---------|--------|----------------|
| `supabase/migrations/202605090001_notifications_assignment_triggers.sql` | CREATE | Table notifications, expo_push_token, correction RLS, RPC distance, triggers distribution et réponse |
| `supabase/functions/send-push-notification/index.ts` | CREATE | Edge Function : envoie un message push Expo |
| `src/shared/types/database.ts` | MODIFY | Ajout du type `Notification`, `assignmentId` dans `RequestPreview` |
| `src/data/fixtures.ts` | MODIFY | Ajout de `assignmentId?: string` dans `RequestPreview` |
| `src/features/notifications/hooks/useNotifications.ts` | CREATE | Hook : fetch + Realtime + mutations (markRead, markAllRead, deleteOne, deleteAll) |
| `src/features/worker/hooks/useRespondToAssignment.ts` | CREATE | Hook : mutation accept/decline d'un assignment |
| `src/features/worker/hooks/useIncomingRequests.ts` | MODIFY | Utiliser le nouveau RPC `get_worker_incoming_requests`, exposer `assignmentId` et vraie distance |
| `src/features/worker/WorkerHomeScreen.tsx` | MODIFY | Brancher les boutons Accepter/Refuser sur `useRespondToAssignment` |
| `src/features/notifications/NotificationsScreen.tsx` | MODIFY | Réécriture complète : données réelles, swipe-to-delete, mark-all-read, delete-all |

---

## Task 1 — Migration DB : table notifications + RPC distance + triggers

**Files:**
- Create: `supabase/migrations/202605090001_notifications_assignment_triggers.sql`

- [ ] **Step 1.1 : Écrire la migration complète**

```sql
-- supabase/migrations/202605090001_notifications_assignment_triggers.sql

-- ── 1. expo_push_token sur profiles ──────────────────────────────────────────
alter table public.profiles
  add column if not exists expo_push_token text;

-- ── 2. Table notifications ────────────────────────────────────────────────────
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  type       text not null check (type in ('mission', 'message', 'system')),
  title      text not null,
  body       text not null,
  data       jsonb,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

create policy "Users read own notifications"
  on public.notifications for select using (auth.uid() = user_id);

create policy "Users update own notifications"
  on public.notifications for update using (auth.uid() = user_id);

create policy "Users delete own notifications"
  on public.notifications for delete using (auth.uid() = user_id);

-- ── 3. Correction RLS service_requests : workers avec assignment peuvent lire ─
drop policy if exists "Request participants can read" on public.service_requests;

create policy "Request participants can read"
  on public.service_requests for select using (
    auth.uid() = client_id
    or auth.uid() = assigned_worker_id
    or exists (
      select 1 from public.request_assignments ra
      where ra.request_id = service_requests.id
        and ra.worker_id = auth.uid()
    )
  );

-- ── 4. RPC : demandes proposées au worker avec distance triée ─────────────────
create or replace function public.get_worker_incoming_requests(p_worker_id uuid)
returns table (
  assignment_id   uuid,
  request_id      uuid,
  category_name   text,
  category_slug   text,
  title           text,
  address         text,
  urgency         text,
  estimated_price numeric,
  distance_m      double precision
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    ra.id                                                         as assignment_id,
    sr.id                                                         as request_id,
    sc.name                                                       as category_name,
    sc.slug                                                       as category_slug,
    sr.title,
    sr.address,
    sr.urgency,
    sr.estimated_price,
    case
      when sr.location is not null and wp.last_location is not null
        then st_distance(sr.location, wp.last_location)
      else null
    end                                                           as distance_m
  from public.request_assignments ra
  join public.service_requests     sr on sr.id = ra.request_id
  left join public.service_categories sc on sc.id = sr.category_id
  join public.worker_profiles      wp on wp.user_id = p_worker_id
  where ra.worker_id = p_worker_id
    and ra.status    = 'proposed'
  order by
    case
      when sr.location is not null and wp.last_location is not null
        then st_distance(sr.location, wp.last_location)
    end asc nulls last,
    ra.proposed_at desc;
$$;

-- ── 5. Trigger : distribuer les assignments à l'INSERT d'une service_request ──
create or replace function public.distribute_request_assignments()
returns trigger as $$
begin
  if new.assigned_worker_id is not null then
    -- Demande directe : un seul assignment pour le travailleur choisi
    insert into public.request_assignments (request_id, worker_id, status)
    values (new.id, new.assigned_worker_id, 'proposed')
    on conflict (request_id, worker_id) do nothing;

    insert into public.notifications (user_id, type, title, body, data)
    values (
      new.assigned_worker_id,
      'mission',
      'Nouvelle demande pour vous',
      coalesce(new.title, 'Demande de service'),
      jsonb_build_object('request_id', new.id, 'kind', 'direct')
    );

  else
    -- Broadcast : tous les workers disponibles dans le rayon
    insert into public.request_assignments (request_id, worker_id, status)
    select new.id, wp.user_id, 'proposed'
    from public.worker_profiles wp
    where wp.is_available = true
      and wp.verification_status in ('pending', 'verified')
      and (new.category_id is null or new.category_id = any(wp.category_ids))
      and (
        -- si pas de localisation sur la demande ou le worker, on inclut quand même (ville)
        new.location is null
        or wp.last_location is null
        or st_dwithin(wp.last_location, new.location, wp.service_radius_km * 1000)
      )
    on conflict (request_id, worker_id) do nothing;

    -- Une notification par assignment créé
    insert into public.notifications (user_id, type, title, body, data)
    select
      ra.worker_id,
      'mission',
      'Nouvelle demande près de vous',
      coalesce(new.title, 'Demande de service'),
      jsonb_build_object('request_id', new.id, 'kind', 'broadcast')
    from public.request_assignments ra
    where ra.request_id = new.id
      and ra.status = 'proposed';
  end if;

  return new;
end;
$$ language plpgsql security definer set search_path = public, extensions;

create trigger on_service_request_created
  after insert on public.service_requests
  for each row execute function public.distribute_request_assignments();

-- ── 6. Trigger : répondre à un assignment (accept / decline) ─────────────────
create or replace function public.handle_assignment_response()
returns trigger as $$
declare
  v_client_id           uuid;
  v_remaining_proposed  integer;
begin
  -- Ne traiter que les transitions proposed → accepted | declined
  if new.status not in ('accepted', 'declined') then return new; end if;
  if old.status != 'proposed' then return new; end if;

  new.responded_at = now();

  select client_id into v_client_id
  from public.service_requests
  where id = new.request_id;

  if new.status = 'accepted' then
    -- Mettre à jour la demande
    update public.service_requests
    set assigned_worker_id = new.worker_id,
        status             = 'accepted'
    where id = new.request_id;

    -- Annuler tous les autres assignments en attente
    update public.request_assignments
    set status = 'cancelled'
    where request_id = new.request_id
      and worker_id != new.worker_id
      and status = 'proposed';

    -- Notifier le client
    insert into public.notifications (user_id, type, title, body, data)
    values (
      v_client_id,
      'mission',
      'Demande acceptée',
      'Un prestataire a accepté votre demande.',
      jsonb_build_object('request_id', new.request_id, 'worker_id', new.worker_id)
    );

  elsif new.status = 'declined' then
    select count(*) into v_remaining_proposed
    from public.request_assignments
    where request_id = new.request_id
      and worker_id != new.worker_id
      and status    = 'proposed';

    -- Si plus aucun worker disponible, annuler la demande et notifier le client
    if v_remaining_proposed = 0 then
      update public.service_requests
      set status = 'cancelled'
      where id = new.request_id
        and status in ('proposed', 'searching');

      insert into public.notifications (user_id, type, title, body, data)
      values (
        v_client_id,
        'mission',
        'Demande refusée',
        'Aucun prestataire n''est disponible pour votre demande.',
        jsonb_build_object('request_id', new.request_id)
      );
    end if;
  end if;

  return new;
end;
$$ language plpgsql security definer set search_path = public, extensions;

create trigger on_assignment_response
  before update on public.request_assignments
  for each row execute function public.handle_assignment_response();
```

- [ ] **Step 1.2 : Appliquer la migration**

```bash
rtk npx supabase db push
```
Attendu : migration appliquée sans erreur.

- [ ] **Step 1.3 : Vérifier dans le SQL editor Supabase**

```sql
-- Vérifie les triggers
select trigger_name, event_manipulation, event_object_table
from information_schema.triggers
where trigger_schema = 'public'
  and trigger_name in ('on_service_request_created', 'on_assignment_response');
-- Attendu : 2 lignes

-- Vérifie le RPC
select routine_name from information_schema.routines
where routine_schema = 'public'
  and routine_name = 'get_worker_incoming_requests';
-- Attendu : 1 ligne

-- Vérifie la table notifications
select column_name, data_type from information_schema.columns
where table_name = 'notifications' and table_schema = 'public';
-- Attendu : id, user_id, type, title, body, data, read, created_at
```

- [ ] **Step 1.4 : Commit**

```bash
rtk git add supabase/migrations/202605090001_notifications_assignment_triggers.sql
rtk git commit -m "feat(db): notifications table, assignment triggers, get_worker_incoming_requests RPC, RLS fix"
```

---

## Task 2 — Edge Function send-push-notification

**Files:**
- Create: `supabase/functions/send-push-notification/index.ts`

- [ ] **Step 2.1 : Créer la fonction**

```typescript
// supabase/functions/send-push-notification/index.ts
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  let body: { token: string; title: string; body: string; data?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400 });
  }

  if (!body.token || !body.title || !body.body) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400 });
  }

  let expoRes: Response;
  try {
    expoRes = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: body.token,
        sound: "default",
        title: body.title,
        body: body.body,
        data: body.data ?? {},
      }),
    });
  } catch (err) {
    console.error("Expo push fetch failed:", err);
    return new Response(JSON.stringify({ error: "Expo unreachable" }), { status: 500 });
  }

  const result = await expoRes.json();
  return new Response(JSON.stringify(result), {
    status: expoRes.ok ? 200 : 500,
    headers: { "Content-Type": "application/json" },
  });
});
```

- [ ] **Step 2.2 : Déployer**

```bash
rtk npx supabase functions deploy send-push-notification
```
Attendu : `send-push-notification` deployed successfully.

- [ ] **Step 2.3 : Commit**

```bash
rtk git add supabase/functions/send-push-notification/index.ts
rtk git commit -m "feat(edge): send-push-notification edge function for Expo push delivery"
```

---

## Task 3 — Types TypeScript : Notification + assignmentId

**Files:**
- Modify: `src/shared/types/database.ts`
- Modify: `src/data/fixtures.ts`

- [ ] **Step 3.1 : Ajouter le type Notification dans database.ts**

Ajouter à la fin de `src/shared/types/database.ts` (après le type `Review`) :

```typescript
export type Notification = {
  id: string;
  user_id: string;
  type: "mission" | "message" | "system";
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  read: boolean;
  created_at: string;
};
```

- [ ] **Step 3.2 : Ajouter assignmentId dans RequestPreview (fixtures.ts)**

Dans `src/data/fixtures.ts`, modifier le type `RequestPreview` :

Remplacer :
```typescript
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
```

Par :
```typescript
export type RequestPreview = {
  id: string;
  assignmentId?: string;
  categorySlug: string;
  category: string;
  title: string;
  address: string;
  distanceKm: number;
  budget: string;
  urgency: "Maintenant" | "Aujourd'hui" | "Planifié";
};
```

- [ ] **Step 3.3 : Typecheck**

```bash
rtk npm run typecheck
```
Attendu : 0 erreur.

- [ ] **Step 3.4 : Commit**

```bash
rtk git add src/shared/types/database.ts src/data/fixtures.ts
rtk git commit -m "feat(types): add Notification type, assignmentId in RequestPreview"
```

---

## Task 4 — Hook useNotifications avec Realtime

**Files:**
- Create: `src/features/notifications/hooks/useNotifications.ts`

- [ ] **Step 4.1 : Créer le hook**

```typescript
// src/features/notifications/hooks/useNotifications.ts
import { useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";
import type { Notification } from "@/shared/types/database";

function notifKey(userId: string) {
  return ["notifications", userId];
}

export function useNotifications() {
  const { user } = useAuth();

  const query = useQuery<Notification[]>({
    queryKey: notifKey(user?.id ?? ""),
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return [];
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as Notification[];
    },
    enabled: !!user,
  });

  // Invalidate on new notification via Realtime
  useEffect(() => {
    if (!user || !hasSupabaseConfig || !supabase) return;
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: notifKey(user.id) });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notifKey(user?.id ?? "") }),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("user_id", user.id)
        .eq("read", false);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notifKey(user?.id ?? "") }),
  });

  const deleteOne = useMutation({
    mutationFn: async (id: string) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notifKey(user?.id ?? "") }),
  });

  const deleteAll = useMutation({
    mutationFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notifKey(user?.id ?? "") }),
  });

  const unreadCount = (query.data ?? []).filter((n) => !n.read).length;

  return { query, unreadCount, markRead, markAllRead, deleteOne, deleteAll };
}
```

- [ ] **Step 4.2 : Typecheck**

```bash
rtk npm run typecheck
```
Attendu : 0 erreur.

- [ ] **Step 4.3 : Commit**

```bash
rtk git add src/features/notifications/hooks/useNotifications.ts
rtk git commit -m "feat(notifications): useNotifications hook with Realtime subscription and bulk actions"
```

---

## Task 5 — Hook useRespondToAssignment

**Files:**
- Create: `src/features/worker/hooks/useRespondToAssignment.ts`

- [ ] **Step 5.1 : Créer le hook**

```typescript
// src/features/worker/hooks/useRespondToAssignment.ts
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useRespondToAssignment() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      response,
    }: {
      assignmentId: string;
      response: "accepted" | "declined";
    }) => {
      if (!user || !hasSupabaseConfig || !supabase) return;
      const { error } = await supabase
        .from("request_assignments")
        .update({ status: response })
        .eq("id", assignmentId)
        .eq("worker_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requests", "incoming"] });
    },
  });
}
```

- [ ] **Step 5.2 : Typecheck**

```bash
rtk npm run typecheck
```
Attendu : 0 erreur.

- [ ] **Step 5.3 : Commit**

```bash
rtk git add src/features/worker/hooks/useRespondToAssignment.ts
rtk git commit -m "feat(worker): useRespondToAssignment mutation hook"
```

---

## Task 6 — Mise à jour useIncomingRequests : RPC avec distance et assignmentId

**Files:**
- Modify: `src/features/worker/hooks/useIncomingRequests.ts`

- [ ] **Step 6.1 : Remplacer le contenu du hook**

Remplacer l'intégralité de `src/features/worker/hooks/useIncomingRequests.ts` par :

```typescript
import { useQuery } from "@tanstack/react-query";
import { fixedIncomingRequests, type RequestPreview } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

type IncomingRpcRow = {
  assignment_id: string;
  request_id: string;
  category_name: string | null;
  category_slug: string | null;
  title: string;
  address: string;
  urgency: string;
  estimated_price: number | null;
  distance_m: number | null;
};

const URGENCY_LABEL: Record<string, RequestPreview["urgency"]> = {
  now: "Maintenant",
  today: "Aujourd'hui",
  scheduled: "Planifié",
};

export function useIncomingRequests() {
  const { user } = useAuth();

  return useQuery<RequestPreview[]>({
    queryKey: ["requests", "incoming", user?.id],
    queryFn: async () => {
      if (!user || !hasSupabaseConfig || !supabase) return fixedIncomingRequests;
      const { data, error } = await supabase.rpc("get_worker_incoming_requests", {
        p_worker_id: user.id,
      });
      if (error) throw error;
      return ((data as IncomingRpcRow[]) ?? []).map((row) => ({
        id: row.request_id,
        assignmentId: row.assignment_id,
        categorySlug: row.category_slug ?? "",
        category: row.category_name ?? "",
        title: row.title,
        address: row.address,
        distanceKm:
          row.distance_m != null ? Math.round(row.distance_m / 100) / 10 : 0,
        budget:
          row.estimated_price != null
            ? `${row.estimated_price.toLocaleString("fr-FR")} GNF`
            : "Devis",
        urgency: URGENCY_LABEL[row.urgency] ?? "Maintenant",
      }));
    },
    staleTime: 15_000,
  });
}
```

- [ ] **Step 6.2 : Typecheck**

```bash
rtk npm run typecheck
```
Attendu : 0 erreur.

- [ ] **Step 6.3 : Commit**

```bash
rtk git add src/features/worker/hooks/useIncomingRequests.ts
rtk git commit -m "feat(worker): useIncomingRequests uses get_worker_incoming_requests RPC with real distance"
```

---

## Task 7 — WorkerHomeScreen : brancher Accepter / Refuser

**Files:**
- Modify: `src/features/worker/WorkerHomeScreen.tsx`

- [ ] **Step 7.1 : Ajouter l'import et le hook**

En haut de `src/features/worker/WorkerHomeScreen.tsx`, ajouter l'import :
```typescript
import { useRespondToAssignment } from "@/features/worker/hooks/useRespondToAssignment";
```

Dans le corps de `WorkerHomeScreen()`, après `const { data: requests, isLoading } = useIncomingRequests();`, ajouter :
```typescript
const respondToAssignment = useRespondToAssignment();
```

- [ ] **Step 7.2 : Remplacer les boutons Accepter / Refuser**

Dans la section `requests!.map((req) => ...)`, remplacer le bloc `<View style={styles.actions}>...</View>` par :

```tsx
<View style={styles.actions}>
  <AppButton
    label="Accepter"
    loading={respondToAssignment.isPending}
    onPress={() => {
      if (!req.assignmentId) return;
      respondToAssignment.mutate(
        { assignmentId: req.assignmentId, response: "accepted" },
        {
          onSuccess: () =>
            navigation.navigate("MissionTracking", {
              requestId: req.id,
              source: "worker",
            }),
        }
      );
    }}
    style={styles.actionBtn}
  />
  <AppButton
    label="Refuser"
    variant="outline"
    loading={respondToAssignment.isPending}
    onPress={() => {
      if (!req.assignmentId) return;
      respondToAssignment.mutate({
        assignmentId: req.assignmentId,
        response: "declined",
      });
    }}
    style={styles.actionBtn}
  />
</View>
```

- [ ] **Step 7.3 : Vérifier que MissionTracking accepte requestId**

Ouvrir `src/core/navigation/types.ts` et vérifier que `MissionTracking` a bien le param `requestId?: string`. Si ce n'est pas le cas, l'ajouter :
```typescript
MissionTracking: { requestId?: string; source?: "client" | "worker" };
```

- [ ] **Step 7.4 : Typecheck**

```bash
rtk npm run typecheck
```
Attendu : 0 erreur.

- [ ] **Step 7.5 : Commit**

```bash
rtk git add src/features/worker/WorkerHomeScreen.tsx src/core/navigation/types.ts
rtk git commit -m "feat(worker): wire up accept/decline assignment buttons with real mutations"
```

---

## Task 8 — NotificationsScreen : réécriture avec données réelles

**Files:**
- Modify: `src/features/notifications/NotificationsScreen.tsx`

- [ ] **Step 8.1 : Remplacer l'intégralité du fichier**

```typescript
// src/features/notifications/NotificationsScreen.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRef } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import Swipeable from "react-native-gesture-handler/Swipeable";
import type { RootStackParamList } from "@/core/navigation/types";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import type { Notification } from "@/shared/types/database";
import { EmptyState } from "@/shared/components/EmptyState";
import { Screen } from "@/shared/components/Screen";
import { ScreenHeader } from "@/shared/components/ScreenHeader";
import { useColors } from "@/shared/theme/ThemeContext";
import { spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Nav = NativeStackNavigationProp<RootStackParamList>;

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "À l'instant";
  if (mins < 60) return `Il y a ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Il y a ${hours} h`;
  return `Il y a ${Math.floor(hours / 24)} j`;
}

function NotificationItem({
  notification,
  onDelete,
  onPress,
}: {
  notification: Notification;
  onDelete: () => void;
  onPress: () => void;
}) {
  const colors = useColors();
  const swipeRef = useRef<Swipeable>(null);

  const iconName =
    notification.type === "mission"
      ? "briefcase-outline"
      : notification.type === "message"
      ? "chatbubble-outline"
      : "information-circle-outline";

  function renderRightActions() {
    return (
      <Pressable
        onPress={() => {
          swipeRef.current?.close();
          onDelete();
        }}
        style={[styles.deleteAction, { backgroundColor: colors.danger }]}
      >
        <Ionicons name="trash-outline" size={22} color={colors.white} />
      </Pressable>
    );
  }

  return (
    <Swipeable ref={swipeRef} renderRightActions={renderRightActions} overshootRight={false}>
      <Pressable
        onPress={onPress}
        style={[
          styles.item,
          { borderBottomColor: colors.border },
          !notification.read && { backgroundColor: colors.surface },
        ]}
      >
        <Ionicons
          name={iconName}
          size={22}
          color={notification.read ? colors.textTertiary : colors.primary}
        />
        <View style={styles.itemContent}>
          <View style={styles.itemHeader}>
            <Text style={[styles.itemTitle, { color: colors.text }]}>
              {notification.title}
            </Text>
            {!notification.read && (
              <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
            )}
          </View>
          <Text
            style={[styles.itemBody, { color: colors.textSecondary }]}
            numberOfLines={2}
          >
            {notification.body}
          </Text>
          <Text style={[styles.itemTime, { color: colors.textTertiary }]}>
            {timeAgo(notification.created_at)}
          </Text>
        </View>
      </Pressable>
    </Swipeable>
  );
}

export function NotificationsScreen() {
  const navigation = useNavigation<Nav>();
  const colors = useColors();
  const { query, unreadCount, markRead, markAllRead, deleteOne, deleteAll } =
    useNotifications();
  const notifications = query.data ?? [];

  function handleDeleteAll() {
    Alert.alert(
      "Supprimer tout",
      "Supprimer toutes les notifications ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => deleteAll.mutate(),
        },
      ]
    );
  }

  const headerRight =
    notifications.length > 0 ? (
      <View style={styles.headerActions}>
        {unreadCount > 0 && (
          <Pressable
            onPress={() => markAllRead.mutate()}
            style={styles.headerBtn}
            accessibilityLabel="Tout marquer comme lus"
          >
            <Ionicons name="checkmark-done-outline" size={22} color={colors.primary} />
          </Pressable>
        )}
        <Pressable
          onPress={handleDeleteAll}
          style={styles.headerBtn}
          accessibilityLabel="Supprimer toutes les notifications"
        >
          <Ionicons name="trash-outline" size={22} color={colors.textSecondary} />
        </Pressable>
      </View>
    ) : undefined;

  return (
    <Screen>
      <ScreenHeader
        title="Notifications"
        onBack={() => navigation.goBack()}
        right={headerRight}
      />
      {notifications.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          title="Aucune notification"
          description="Vous n'avez pas encore de notifications."
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <NotificationItem
              notification={item}
              onDelete={() => deleteOne.mutate(item.id)}
              onPress={() => {
                if (!item.read) markRead.mutate(item.id);
              }}
            />
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: "row", gap: spacing.sm },
  headerBtn: { padding: spacing.xs },
  item: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemContent: { flex: 1 },
  itemHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  itemTitle: { ...typography.bodyMedium, flex: 1 },
  unreadDot: { width: 6, height: 6, borderRadius: 3, marginLeft: spacing.sm },
  itemBody: { ...typography.caption, marginBottom: 2 },
  itemTime: { ...typography.caption },
  deleteAction: {
    justifyContent: "center",
    alignItems: "center",
    width: 72,
  },
});
```

- [ ] **Step 8.2 : Typecheck**

```bash
rtk npm run typecheck
```
Attendu : 0 erreur. Si l'import `Swipeable` échoue, vérifier avec :
```bash
rtk find node_modules/react-native-gesture-handler -name "Swipeable*" -type f
```
Si non trouvé : `npx expo install react-native-gesture-handler`

- [ ] **Step 8.3 : Lint**

```bash
rtk npm run lint
```
Attendu : 0 erreur.

- [ ] **Step 8.4 : Commit**

```bash
rtk git add src/features/notifications/NotificationsScreen.tsx
rtk git commit -m "feat(notifications): real-time screen with swipe-delete, mark-all-read, delete-all"
```

---

## Récapitulatif des changements

| # | Composant | Avant | Après |
|---|-----------|-------|-------|
| 1 | `notifications` table | Inexistante | Créée avec RLS |
| 2 | `distribute_request_assignments` trigger | Inexistant | Dispatch direct/broadcast à l'INSERT |
| 3 | `handle_assignment_response` trigger | Inexistant | Accept→request accepted, Decline→cancel si dernier |
| 4 | `get_worker_incoming_requests` RPC | Inexistant | Assignments proposés + distance triée |
| 5 | `useIncomingRequests` | Query directe, `distanceKm: 0` | Via RPC, vraie distance, expose `assignmentId` |
| 6 | `useRespondToAssignment` | Inexistant | Mutation accept/decline |
| 7 | `WorkerHomeScreen` boutons | `onPress={() => {}}` | Mutation réelle + navigation MissionTracking |
| 8 | `NotificationsScreen` | Mock statique | Realtime + swipe-delete + bulk actions |
| 9 | `send-push-notification` | Inexistant | Edge Function Expo push |

## Dépendances connues

- **Location sur les demandes** : le workflow broadcast utilise `service_requests.location` (geography). Ce champ doit être alimenté à la création de la demande. Si `location IS NULL`, le trigger inclut tous les workers disponibles (fallback large). Wiring de la vraie géolocalisation client à la création de demande est hors scope de ce plan.
- **expo_push_token** : l'enregistrement du token Expo dans `profiles` n'est pas encore implémenté côté app. L'Edge Function est déployée, mais sans token enregistré les push ne seront pas envoyés. C'est une étape suivante (installer `expo-notifications`, créer `usePushToken`).
