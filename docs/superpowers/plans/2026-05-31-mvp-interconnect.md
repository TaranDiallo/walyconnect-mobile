# MVP Interconnexion — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implémenter les 4 fonctionnalités manquantes pour un cycle de mission complet : GPS worker en temps réel, notation post-mission, push notifications, et profil worker complet.

**Architecture:** Chaque phase est indépendante. Toutes les mutations Supabase passent par des hooks TanStack Query existants ou nouveaux qui suivent le pattern `if (!user || !hasSupabaseConfig || !supabase) return fallback`. Les migrations SQL sont `CREATE OR REPLACE` pour rester idempotentes.

**Tech Stack:** React Native / Expo 55, Supabase (PostGIS, pg_net, Vault, Edge Functions Deno), TanStack Query, expo-location, expo-notifications, react-native-maps.

---

## Fichiers touchés

### Phase 1 — GPS worker
| Action | Fichier |
|--------|---------|
| Créer | `src/features/worker/hooks/useWorkerLocationBroadcast.ts` |
| Créer | `supabase/migrations/202605310002_find_available_workers_coords.sql` |
| Modifier | `src/data/fixtures.ts` — type `WorkerPreview` |
| Modifier | `src/features/client/hooks/useNearbyWorkers.ts` — `RpcRow` + `toWorkerPreview` |
| Modifier | `src/features/client/MissionTrackingScreen.tsx` — intégrer le hook (source=worker) |
| Modifier | `src/features/client/NearbyMapScreen.tsx` — marqueurs avec vraies coords |

### Phase 2 — Notation
| Action | Fichier |
|--------|---------|
| Créer | `supabase/migrations/202605310003_mission_ratings.sql` |
| Créer | `src/features/client/hooks/useSubmitRating.ts` |
| Créer | `src/shared/components/RatingModal.tsx` |
| Modifier | `src/features/client/MissionTrackingScreen.tsx` — RatingModal après validation |

### Phase 3 — Push notifications
| Action | Fichier |
|--------|---------|
| Créer | `src/core/notifications/useRegisterPushToken.ts` |
| Créer | `supabase/functions/send-push/index.ts` |
| Créer | `supabase/migrations/202605310004_push_notification_trigger.sql` |
| Modifier | `src/core/providers/AppProviders.tsx` — enregistrement token au login |

### Phase 4 — Profil worker complet
| Action | Fichier |
|--------|---------|
| Modifier | `src/features/worker/EditWorkerProfileScreen.tsx` — avatar, CityPickerField, ID upload |
| Modifier | `src/features/onboarding/SignupWorkerScreen.tsx` — CityPickerField pour ville |

---

## Phase 1 — GPS worker en mission

### Task 1 : Migration RPC find_available_workers (coords)

**Files:**
- Créer : `supabase/migrations/202605310002_find_available_workers_coords.sql`

- [ ] **Créer la migration**

```sql
-- supabase/migrations/202605310002_find_available_workers_coords.sql
-- Ajoute worker_lat + worker_lng au résultat pour permettre le placement
-- de marqueurs sur la carte sans calcul côté client.

drop function if exists public.find_available_workers(double precision, double precision, integer, uuid);

create or replace function public.find_available_workers(
  _lat              double precision,
  _lng              double precision,
  _radius_km        integer  default 10,
  _category_id      uuid     default null
)
returns table (
  worker_id           uuid,
  full_name           text,
  headline            text,
  min_price           integer,
  rating              numeric,
  completed_jobs      integer,
  distance_m          double precision,
  verification_status text,
  primary_category_id uuid,
  worker_lat          double precision,
  worker_lng          double precision
)
language sql stable security definer
set search_path = public, extensions
as $$
  select
    wp.user_id                                                           as worker_id,
    p.full_name,
    wp.headline,
    wp.min_price,
    wp.rating,
    wp.completed_jobs,
    st_distance(
      wp.last_location,
      st_setsrid(st_makepoint(_lng, _lat), 4326)::geography
    )                                                                    as distance_m,
    wp.verification_status::text,
    wp.category_ids[1]                                                   as primary_category_id,
    st_y(wp.last_location::geometry)                                     as worker_lat,
    st_x(wp.last_location::geometry)                                     as worker_lng
  from public.worker_profiles wp
  join public.profiles p on p.user_id = wp.user_id
  where wp.is_available = true
    and wp.verification_status in ('pending', 'verified')
    and wp.last_location is not null
    and st_dwithin(
      wp.last_location,
      st_setsrid(st_makepoint(_lng, _lat), 4326)::geography,
      least(_radius_km, wp.service_radius_km) * 1000
    )
    and (_category_id is null or _category_id = any(wp.category_ids))
  order by distance_m asc, wp.rating desc, wp.completed_jobs desc;
$$;
```

- [ ] **Appliquer la migration**

```bash
rtk npx supabase db push
```

Résultat attendu : `Applying migration 202605310002...` sans erreur.

- [ ] **Commit**

```bash
rtk git add supabase/migrations/202605310002_find_available_workers_coords.sql
rtk git commit -m "feat(db): add worker_lat/lng to find_available_workers RPC"
```

---

### Task 2 : Mettre à jour WorkerPreview + useNearbyWorkers

**Files:**
- Modifier : `src/data/fixtures.ts`
- Modifier : `src/features/client/hooks/useNearbyWorkers.ts`

- [ ] **Ajouter latitude/longitude optionnels à WorkerPreview dans fixtures.ts**

Dans `src/data/fixtures.ts`, modifier le type `WorkerPreview` (lignes 16–27) :

```typescript
export type WorkerPreview = {
  id: string;
  name: string;
  trade: string;
  categoryId?: string;
  rating: number;
  completedJobs: number;
  distanceKm: number;
  etaMinutes: number;
  priceHint: string;
  available: boolean;
  yearsExperience?: number;
  verificationStatus?: "pending" | "verified" | "rejected";
  latitude?: number;
  longitude?: number;
};
```

- [ ] **Mettre à jour RpcRow et toWorkerPreview dans useNearbyWorkers.ts**

Dans `src/features/client/hooks/useNearbyWorkers.ts`, modifier :

```typescript
type RpcRow = {
  worker_id: string;
  full_name: string;
  headline: string | null;
  min_price: number | null;
  rating: number;
  completed_jobs: number;
  distance_m: number;
  verification_status: string;
  primary_category_id: string | null;
  worker_lat: number | null;
  worker_lng: number | null;
};

function toWorkerPreview(w: RpcRow): WorkerPreview {
  return {
    id: w.worker_id,
    name: w.full_name,
    trade: w.headline ?? "Prestataire",
    categoryId: w.primary_category_id ?? inferCategorySlug(w.headline) ?? undefined,
    rating: w.rating,
    completedJobs: w.completed_jobs,
    distanceKm: Math.round((w.distance_m / 1000) * 10) / 10,
    etaMinutes: Math.max(1, Math.round((w.distance_m / 1000) * 3)),
    priceHint: w.min_price
      ? `À partir de ${w.min_price.toLocaleString("fr-FR")} GNF`
      : "Devis sur place",
    available: true,
    verificationStatus: w.verification_status as WorkerPreview["verificationStatus"],
    latitude: w.worker_lat ?? undefined,
    longitude: w.worker_lng ?? undefined,
  };
}
```

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/data/fixtures.ts src/features/client/hooks/useNearbyWorkers.ts
rtk git commit -m "feat(types): add optional lat/lng to WorkerPreview from RPC"
```

---

### Task 3 : useWorkerLocationBroadcast

**Files:**
- Créer : `src/features/worker/hooks/useWorkerLocationBroadcast.ts`

- [ ] **Créer le hook**

```typescript
// src/features/worker/hooks/useWorkerLocationBroadcast.ts
import { useEffect, useRef } from "react";
import * as Location from "expo-location";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

const ACTIVE_STATUSES = new Set(["accepted", "en_route", "arrived", "in_progress"]);

export function useWorkerLocationBroadcast(missionStatus: string | undefined) {
  const { user } = useAuth();
  const subRef = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    const isActive = !!missionStatus && ACTIVE_STATUSES.has(missionStatus);

    if (!isActive || !user || !hasSupabaseConfig || !supabase) {
      subRef.current?.remove();
      subRef.current = null;
      return;
    }

    const sb = supabase;
    const uid = user.id;

    void (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      subRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 30_000,
          distanceInterval: 20,
        },
        async (loc) => {
          const { latitude, longitude } = loc.coords;
          await sb
            .from("worker_profiles")
            .update({
              last_location: `SRID=4326;POINT(${longitude} ${latitude})`,
              last_location_at: new Date().toISOString(),
            })
            .eq("user_id", uid);
        },
      );
    })();

    return () => {
      subRef.current?.remove();
      subRef.current = null;
    };
  }, [missionStatus, user?.id]);
}
```

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/features/worker/hooks/useWorkerLocationBroadcast.ts
rtk git commit -m "feat(worker): broadcast GPS location every 30s during active mission"
```

---

### Task 4 : Intégrer useWorkerLocationBroadcast dans MissionTrackingScreen

**Files:**
- Modifier : `src/features/client/MissionTrackingScreen.tsx`

`MissionTrackingScreen` est l'écran actif du worker en cours de mission (il gère les transitions `accepted → en_route → arrived → in_progress → worker_done` via `WORKER_TRANSITIONS` et `source === "worker"`). C'est le bon endroit pour le GPS broadcast.

- [ ] **Ajouter l'import**

Dans `MissionTrackingScreen.tsx`, ajouter en haut des imports :

```typescript
import { useWorkerLocationBroadcast } from "@/features/worker/hooks/useWorkerLocationBroadcast";
```

- [ ] **Appeler le hook**

Dans le corps de `MissionTrackingScreen`, juste après `const source = route.params?.source ?? "client";` et les autres hooks (lignes ~151-160), ajouter :

```typescript
// GPS broadcast actif uniquement côté worker et quand la mission est en cours
useWorkerLocationBroadcast(source === "worker" ? status : undefined);
```

`status` est déjà calculé à la ligne suivante dans le fichier : `const status = missionData?.status ?? ...`. S'assurer que `useWorkerLocationBroadcast` est appelé APRÈS la définition de `status`.

La ligne complète en contexte :

```typescript
const status = missionData?.status ?? (demo ? fixedActiveMission.status : "searching");
// ...autres variables dérivées...
useWorkerLocationBroadcast(source === "worker" ? status : undefined);
```

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/features/client/MissionTrackingScreen.tsx
rtk git commit -m "feat(worker): broadcast GPS in MissionTrackingScreen when source=worker"
```

---

### Task 5 : NearbyMapScreen — marqueurs avec vraies coords

**Files:**
- Modifier : `src/features/client/NearbyMapScreen.tsx`

- [ ] **Remplacer la fonction de placement des marqueurs**

Dans `NearbyMapScreen.tsx`, la fonction `workerMarkerCoord` (ligne ~85-92 de MissionTrackingScreen, similaire dans NearbyMapScreen) calcule une coord fictive à partir de `distanceKm`. Remplacer par une version qui utilise les vraies coords quand disponibles :

Trouver dans `NearbyMapScreen.tsx` la fonction qui calcule les coordonnées des markers (chercher `distanceKm` ou `angle`). La remplacer par :

```typescript
function workerCoord(
  w: WorkerPreview,
  idx: number,
  centerLat: number,
  centerLng: number,
): { latitude: number; longitude: number } {
  // Utilise les vraies coords Supabase si disponibles
  if (w.latitude != null && w.longitude != null) {
    return { latitude: w.latitude, longitude: w.longitude };
  }
  // Fallback: placement radial fictif pour le mode démo
  const angle = (idx * 137.5 * Math.PI) / 180;
  const deg = w.distanceKm / 111;
  return {
    latitude: centerLat + deg * Math.cos(angle),
    longitude: centerLng + deg * Math.sin(angle),
  };
}
```

Mettre à jour les appels à l'ancienne fonction pour utiliser `workerCoord(w, idx, DEFAULT_CENTER.latitude, DEFAULT_CENTER.longitude)`.

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/features/client/NearbyMapScreen.tsx
rtk git commit -m "feat(map): use real worker GPS coords on NearbyMapScreen when available"
```

---

## Phase 2 — Notation post-mission

### Task 6 : Migration mission_ratings

**Files:**
- Créer : `supabase/migrations/202605310003_mission_ratings.sql`

- [ ] **Créer la migration**

```sql
-- supabase/migrations/202605310003_mission_ratings.sql

-- ── 1. Table des notations ────────────────────────────────────────────────────
create table if not exists public.mission_ratings (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references public.service_requests(id) on delete cascade,
  rater_id    uuid not null references auth.users(id),
  ratee_id    uuid not null references auth.users(id),
  rating      smallint not null check (rating between 1 and 5),
  created_at  timestamptz not null default now(),
  unique (request_id, rater_id)
);

alter table public.mission_ratings enable row level security;

create policy "Rater can insert own rating"
  on public.mission_ratings for insert
  with check (auth.uid() = rater_id);

create policy "Anyone can read ratings"
  on public.mission_ratings for select using (true);

-- ── 2. Trigger : recalcule rating + completed_jobs sur worker ─────────────────
create or replace function public.update_worker_stats_on_rating()
returns trigger as $$
begin
  update public.worker_profiles
  set
    rating         = (select round(avg(mr.rating)::numeric, 2) from public.mission_ratings mr where mr.ratee_id = new.ratee_id),
    completed_jobs = (select count(*) from public.mission_ratings mr where mr.ratee_id = new.ratee_id)
  where user_id = new.ratee_id;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger on_mission_rating_created
  after insert on public.mission_ratings
  for each row execute function public.update_worker_stats_on_rating();

-- ── 3. RPC submit_rating ──────────────────────────────────────────────────────
create or replace function public.submit_rating(
  p_request_id  uuid,
  p_rating      smallint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client_id uuid;
  v_worker_id uuid;
begin
  select client_id, assigned_worker_id
  into   v_client_id, v_worker_id
  from   public.service_requests
  where  id = p_request_id;

  if v_client_id is null then
    raise exception 'Request not found';
  end if;

  if auth.uid() != v_client_id then
    raise exception 'Not authorized: only the client can rate this mission';
  end if;

  if v_worker_id is null then
    raise exception 'No worker assigned to this mission';
  end if;

  insert into public.mission_ratings (request_id, rater_id, ratee_id, rating)
  values (p_request_id, auth.uid(), v_worker_id, p_rating);

  -- Ferme la mission
  update public.service_requests
  set status = 'closed'
  where id = p_request_id
    and status in ('client_confirmed', 'worker_done');
end;
$$;
```

- [ ] **Appliquer la migration**

```bash
rtk npx supabase db push
```

Résultat attendu : `Applying migration 202605310003...` sans erreur.

- [ ] **Commit**

```bash
rtk git add supabase/migrations/202605310003_mission_ratings.sql
rtk git commit -m "feat(db): add mission_ratings table, trigger, and submit_rating RPC"
```

---

### Task 7 : Hook useSubmitRating

**Files:**
- Créer : `src/features/client/hooks/useSubmitRating.ts`

- [ ] **Créer le hook**

```typescript
// src/features/client/hooks/useSubmitRating.ts
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useSubmitRating() {
  return useMutation({
    mutationFn: async ({
      requestId,
      rating,
    }: {
      requestId: string;
      rating: number;
    }) => {
      if (!hasSupabaseConfig || !supabase) return;
      const { error } = await supabase.rpc("submit_rating", {
        p_request_id: requestId,
        p_rating: rating,
      });
      if (error) throw error;
    },
    onSuccess: (_, { requestId }) => {
      queryClient.invalidateQueries({ queryKey: ["missionHistory"] });
      queryClient.invalidateQueries({ queryKey: ["mission-tracking", requestId] });
    },
  });
}
```

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/features/client/hooks/useSubmitRating.ts
rtk git commit -m "feat(client): add useSubmitRating hook calling submit_rating RPC"
```

---

### Task 8 : Composant RatingModal

**Files:**
- Créer : `src/shared/components/RatingModal.tsx`

- [ ] **Créer le composant**

```typescript
// src/shared/components/RatingModal.tsx
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/shared/components/AppButton";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { typography } from "@/shared/theme/typography";

type Props = {
  visible: boolean;
  workerName: string;
  onSubmit: (rating: number) => void;
  onSkip: () => void;
  loading?: boolean;
};

export function RatingModal({ visible, workerName, onSubmit, onSkip, loading }: Props) {
  const colors = useColors();
  const [selected, setSelected] = useState(0);

  const handleSubmit = () => {
    if (selected === 0) return;
    onSubmit(selected);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onSkip}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.background }]}>
          <Text style={[styles.title, { color: colors.text }]}>
            {"Évaluer le prestataire"}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {`Comment s'est passée votre mission avec ${workerName} ?`}
          </Text>

          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setSelected(n)} hitSlop={10}>
                <Ionicons
                  name={n <= selected ? "star" : "star-outline"}
                  size={44}
                  color={n <= selected ? "#F59E0B" : colors.border}
                />
              </Pressable>
            ))}
          </View>

          <AppButton
            label="Valider"
            onPress={handleSubmit}
            disabled={selected === 0}
            loading={loading}
            style={styles.button}
          />
          <Pressable onPress={onSkip} hitSlop={8} style={styles.skipWrap} disabled={loading}>
            <Text style={[styles.skip, { color: colors.textSecondary }]}>{"Ignorer"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
  },
  card: {
    width: "100%",
    borderRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxxl,
    alignItems: "center",
    gap: spacing.lg,
  },
  title: { ...typography.h2, textAlign: "center" },
  subtitle: { ...typography.body, textAlign: "center" },
  stars: { flexDirection: "row", gap: spacing.sm, marginVertical: spacing.sm },
  button: { width: "100%" },
  skipWrap: { paddingVertical: spacing.sm },
  skip: { ...typography.body },
});
```

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/shared/components/RatingModal.tsx
rtk git commit -m "feat(ui): add RatingModal component (1-5 stars, skip support)"
```

---

### Task 9 : Intégrer RatingModal dans MissionTrackingScreen

**Files:**
- Modifier : `src/features/client/MissionTrackingScreen.tsx`

- [ ] **Ajouter les imports**

En haut de `MissionTrackingScreen.tsx`, ajouter :

```typescript
import { RatingModal } from "@/shared/components/RatingModal";
import { useSubmitRating } from "@/features/client/hooks/useSubmitRating";
```

- [ ] **Ajouter l'état ratingVisible et le hook**

Dans le corps de `MissionTrackingScreen`, après les hooks `updateStatus` et `cancelRequest` (lignes ~154-156), ajouter :

```typescript
const submitRating = useSubmitRating();
const [ratingVisible, setRatingVisible] = useState(false);
```

- [ ] **Modifier le bouton "Valider le travail"**

Trouver le bloc `{canValidate && (` (ligne ~433). Remplacer le `onPress` :

```typescript
{canValidate && (
  <AppButton
    label="Valider le travail"
    loading={updateStatus.isPending}
    onPress={() => {
      if (!requestId) return;
      updateStatus.mutate(
        { requestId, status: "client_confirmed" },
        { onSuccess: () => setRatingVisible(true) },
      );
    }}
  />
)}
```

- [ ] **Ajouter RatingModal juste avant la fermeture du return principal**

Dans le bloc `return (` du layout tracking (juste avant le dernier `</View>` ou `</Screen>`), ajouter :

```typescript
<RatingModal
  visible={ratingVisible}
  workerName={worker?.name ?? "le prestataire"}
  loading={submitRating.isPending}
  onSubmit={(rating) => {
    if (!requestId) { navigation.navigate("ClientMissions" as never); return; }
    submitRating.mutate(
      { requestId, rating },
      { onSuccess: () => { setRatingVisible(false); navigation.navigate("ClientMissions" as never); } },
    );
  }}
  onSkip={() => {
    setRatingVisible(false);
    if (requestId) {
      updateStatus.mutate(
        { requestId, status: "closed" },
        { onSuccess: () => navigation.navigate("ClientMissions" as never) },
      );
    } else {
      navigation.navigate("ClientMissions" as never);
    }
  }}
/>
```

Ce `RatingModal` doit être ajouté dans **chacun des blocs de retour** qui peut afficher le bouton "Valider" (le layout `showMap`). Il faut le placer à la fin du JSX retourné dans le bloc `if (showMap) { return (...) }`.

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/features/client/MissionTrackingScreen.tsx
rtk git commit -m "feat(mission): show RatingModal after client validates work"
```

---

## Phase 3 — Push notifications

### Task 10 : Hook useRegisterPushToken

**Files:**
- Créer : `src/core/notifications/useRegisterPushToken.ts`

- [ ] **Créer le hook**

```typescript
// src/core/notifications/useRegisterPushToken.ts
import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

const EAS_PROJECT_ID = "08399447-7be2-44c4-b842-221ec69ea11e";

export function useRegisterPushToken() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user || !hasSupabaseConfig || !supabase) return;
    const sb = supabase;
    const uid = user.id;

    void (async () => {
      // Canal Android requis avant de demander la permission
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
          name: "default",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF6B35",
        });
      }

      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== "granted") return;

      const { data: tokenData } = await Notifications.getExpoPushTokenAsync({
        projectId: EAS_PROJECT_ID,
      });

      // Ne mettre à jour que si le token a changé
      const { data: profile } = await sb
        .from("profiles")
        .select("expo_push_token")
        .eq("user_id", uid)
        .single();

      if (profile?.expo_push_token === tokenData) return;

      await sb
        .from("profiles")
        .update({ expo_push_token: tokenData })
        .eq("user_id", uid);
    })();
  }, [user?.id]);
}
```

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/core/notifications/useRegisterPushToken.ts
rtk git commit -m "feat(push): add useRegisterPushToken hook (Expo push token → profiles)"
```

---

### Task 11 : Appeler useRegisterPushToken dans AppProviders

**Files:**
- Modifier : `src/core/providers/AppProviders.tsx`

- [ ] **Ajouter le composant PushTokenRegistrar et l'intégrer**

Remplacer le contenu de `AppProviders.tsx` :

```typescript
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/core/auth/AuthProvider";
import { useRegisterPushToken } from "@/core/notifications/useRegisterPushToken";
import { TabBarProvider } from "@/core/navigation/TabBarContext";
import { queryClient } from "@/core/query";
import { ThemeProvider } from "@/shared/theme/ThemeContext";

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
```

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/core/providers/AppProviders.tsx
rtk git commit -m "feat(push): register Expo push token on login via PushTokenRegistrar"
```

---

### Task 12 : Edge Function send-push

**Files:**
- Créer : `supabase/functions/send-push/index.ts`

- [ ] **Créer la structure de répertoire**

```bash
mkdir -p /Users/haussman/devStudio/walyconnect-mobile/supabase/functions/send-push
```

- [ ] **Créer la Edge Function**

```typescript
// supabase/functions/send-push/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req: Request) => {
  try {
    const { user_id, title, body, data } = await req.json() as {
      user_id: string;
      title: string;
      body: string;
      data?: Record<string, unknown>;
    };

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: profile } = await supabase
      .from("profiles")
      .select("expo_push_token")
      .eq("user_id", user_id)
      .single();

    const token = profile?.expo_push_token as string | null;
    if (!token) {
      return new Response(JSON.stringify({ sent: false, reason: "no_token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const resp = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        to: token,
        title,
        body,
        data: data ?? {},
        sound: "default",
        priority: "high",
      }),
    });

    const result = await resp.json() as {
      data?: { status: string; details?: { error?: string } };
    };

    // Token expiré : nettoyer pour ne plus tenter d'envoyer
    if (result?.data?.status === "error" &&
        result?.data?.details?.error === "DeviceNotRegistered") {
      await supabase
        .from("profiles")
        .update({ expo_push_token: null })
        .eq("user_id", user_id);
    }

    return new Response(JSON.stringify({ sent: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
```

- [ ] **Déployer la Edge Function**

```bash
rtk npx supabase functions deploy send-push --no-verify-jwt
```

Résultat attendu : `Deployed send-push` sans erreur.

- [ ] **Commit**

```bash
rtk git add supabase/functions/send-push/index.ts
rtk git commit -m "feat(edge): add send-push Edge Function (Expo push via Supabase)"
```

---

### Task 13 : Migration trigger push sur notifications

**Files:**
- Créer : `supabase/migrations/202605310004_push_notification_trigger.sql`

**Prérequis :** Avant d'appliquer cette migration, créer deux secrets dans Supabase Vault (dashboard → Settings → Vault) :
- `supabase_url` = `https://pphizrxhrebhtnntdgtj.supabase.co`
- `service_role_key` = la clé depuis Project Settings → API → service_role

- [ ] **Créer la migration**

```sql
-- supabase/migrations/202605310004_push_notification_trigger.sql
-- Déclenche un push Expo à chaque notification in-app insérée.
-- Nécessite deux secrets Vault : supabase_url et service_role_key.
-- L'appel pg_net est asynchrone non-bloquant : une erreur push ne fait
-- pas échouer la transaction principale.

create or replace function public.notify_push_on_notification()
returns trigger as $$
declare
  v_url text;
  v_key text;
begin
  select decrypted_secret into v_url
  from vault.decrypted_secrets
  where name = 'supabase_url';

  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'service_role_key';

  -- Si les secrets ne sont pas configurés, skip silencieusement
  if v_url is null or v_key is null then
    return new;
  end if;

  perform net.http_post(
    url     := v_url || '/functions/v1/send-push',
    body    := jsonb_build_object(
                 'user_id', new.user_id,
                 'title',   new.title,
                 'body',    new.body,
                 'data',    coalesce(new.data, '{}'::jsonb)
               )::text,
    headers := jsonb_build_object(
                 'Content-Type',  'application/json',
                 'Authorization', 'Bearer ' || v_key
               )
  );

  return new;
end;
$$ language plpgsql security definer set search_path = public, vault;

drop trigger if exists on_notification_push on public.notifications;
create trigger on_notification_push
  after insert on public.notifications
  for each row execute function public.notify_push_on_notification();
```

- [ ] **Appliquer la migration**

```bash
rtk npx supabase db push
```

Résultat attendu : `Applying migration 202605310004...` sans erreur.

- [ ] **Commit**

```bash
rtk git add supabase/migrations/202605310004_push_notification_trigger.sql
rtk git commit -m "feat(db): trigger push notification via pg_net on notifications INSERT"
```

---

## Phase 4 — Profil worker complet

### Task 14 : EditWorkerProfileScreen — avatar + CityPickerField + ID upload

**Files:**
- Modifier : `src/features/worker/EditWorkerProfileScreen.tsx`

- [ ] **Ajouter les imports manquants**

En haut de `EditWorkerProfileScreen.tsx`, ajouter :

```typescript
import { Avatar } from "@/shared/components/Avatar";
import { CityPickerField } from "@/shared/components/CityPickerField";
import { useAvatarUpload } from "@/features/profile/hooks/useAvatarUpload";
import { useIdDocumentUpload } from "@/features/worker/hooks/useIdDocumentUpload";
import { Pressable } from "react-native"; // déjà présent, vérifier
```

- [ ] **Ajouter les hooks et l'état avatar**

Dans le corps de `EditWorkerProfileScreen`, après les hooks existants (`useUpdateWorkerProfile`, etc.) :

```typescript
const uploadAvatar = useAvatarUpload();
const uploadIdDocument = useIdDocumentUpload();
const [avatarUri, setAvatarUri] = useState<string | null>(
  profile?.avatar_url ?? null,
);

const handleAvatarPress = async () => {
  const newUri = await uploadAvatar.mutateAsync();
  if (newUri) setAvatarUri(newUri);
};

const handleIdUpload = async () => {
  await uploadIdDocument.mutateAsync();
};
```

- [ ] **Ajouter la section avatar en haut du formulaire**

Dans le JSX, juste après `<ScreenHeader ... />` et avant le premier `<Input>`, ajouter :

```typescript
{/* Avatar */}
<Pressable onPress={handleAvatarPress} style={styles.avatarWrap}>
  <Avatar
    name={profile?.full_name ?? ""}
    size={80}
    uri={avatarUri ?? undefined}
  />
  <View style={[styles.avatarEditBadge, { backgroundColor: colors.primary }]}>
    <Ionicons name="camera" size={14} color="#fff" />
  </View>
</Pressable>
```

Ajouter dans `StyleSheet.create` :

```typescript
avatarWrap: {
  alignSelf: "center",
  marginBottom: spacing.xl,
  position: "relative",
},
avatarEditBadge: {
  position: "absolute",
  bottom: 0,
  right: 0,
  width: 26,
  height: 26,
  borderRadius: 13,
  alignItems: "center",
  justifyContent: "center",
},
```

- [ ] **Remplacer le TextInput base_city par CityPickerField**

Trouver dans le JSX le `<Input label="..." value={baseCity}` qui correspond à la ville (chercher `baseCity`). Le remplacer par :

```typescript
<CityPickerField
  label="Ville d'intervention"
  value={baseCity}
  onChange={setBaseCity}
/>
```

- [ ] **Ajouter la section pièce d'identité en bas du formulaire**

Juste avant le bouton "Enregistrer", ajouter :

```typescript
{/* Pièce d'identité */}
<View style={[styles.idSection, { borderColor: colors.border }]}>
  <Text style={[styles.idTitle, { color: colors.text }]}>
    {"Pièce d'identité"}
  </Text>
  {workerProfile?.identity_document_url ? (
    <View style={styles.idStatus}>
      <Ionicons
        name={workerProfile.verification_status === "verified" ? "checkmark-circle" : "time-outline"}
        size={16}
        color={workerProfile.verification_status === "verified" ? colors.success : colors.warning}
      />
      <Text style={[styles.idStatusText, {
        color: workerProfile.verification_status === "verified" ? colors.success : colors.warning
      }]}>
        {workerProfile.verification_status === "verified"
          ? "Document vérifié"
          : workerProfile.verification_status === "rejected"
            ? "Document rejeté — à renouveler"
            : "Document soumis · En attente de vérification"}
      </Text>
    </View>
  ) : (
    <AppButton
      label="Ajouter un document d'identité"
      variant="outline"
      loading={uploadIdDocument.isPending}
      onPress={handleIdUpload}
    />
  )}
</View>
```

Ajouter dans `StyleSheet.create` :

```typescript
idSection: {
  borderWidth: 1,
  borderRadius: radii.lg,
  padding: spacing.lg,
  gap: spacing.md,
},
idTitle: { ...typography.label },
idStatus: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
idStatusText: { ...typography.body, flex: 1 },
```

Note : `colors.success` et `colors.warning` sont disponibles dans le thème (vérifier dans `src/shared/theme/colors.ts` et utiliser les clés exactes).

- [ ] **Vérifier le typecheck et lint**

```bash
rtk npm run check
```

Résultat attendu : 0 erreurs TypeScript, 0 warnings lint.

- [ ] **Commit**

```bash
rtk git add src/features/worker/EditWorkerProfileScreen.tsx
rtk git commit -m "feat(worker-profile): add avatar upload, CityPickerField, and ID document upload"
```

---

### Task 15 : SignupWorkerScreen — CityPickerField pour la ville

**Files:**
- Modifier : `src/features/onboarding/SignupWorkerScreen.tsx`

- [ ] **Ajouter l'import CityPickerField**

En haut de `SignupWorkerScreen.tsx`, ajouter :

```typescript
import { CityPickerField } from "@/shared/components/CityPickerField";
```

- [ ] **Remplacer le champ ville par CityPickerField**

Dans le JSX (lignes ~150-157), remplacer :

```typescript
<Input
  label="Ville"
  leftIcon="business-outline"
  value={city}
  onChangeText={setCity}
  placeholder="Ex: Conakry"
  autoCapitalize="words"
/>
```

par :

```typescript
<CityPickerField
  label="Ville"
  value={city}
  onChange={setCity}
/>
```

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/features/onboarding/SignupWorkerScreen.tsx
rtk git commit -m "feat(onboarding): replace city TextInput with CityPickerField in SignupWorkerScreen"
```

---

## Vérification finale

- [ ] **Typecheck global**

```bash
rtk npm run check
```

Résultat attendu : 0 erreurs, 0 warnings.

- [ ] **Test manuel Phase 1** — Simulateur (GPS fictif) ou device physique
  1. Connecter un compte worker
  2. Accepter une demande entrante
  3. Dans WorkerRequestDetailScreen, vérifier dans Supabase dashboard (Table `worker_profiles`) que `last_location` se met à jour toutes les 30s
  4. Côté client, ouvrir MissionTrackingScreen → vérifier que le marqueur worker est positionné

- [ ] **Test manuel Phase 2** — Device physique (2 comptes)
  1. Worker passe en "Travail terminé" (`worker_done`)
  2. Client appuie "Valider le travail" → RatingModal s'ouvre
  3. Sélectionner 4 étoiles, appuyer "Valider"
  4. Vérifier dans Supabase que `mission_ratings` contient la note et que `worker_profiles.rating` est recalculé
  5. Répéter avec "Ignorer" → mission doit passer à `closed`

- [ ] **Test manuel Phase 3** — Device physique
  1. Vérifier que les secrets Vault sont configurés (supabase_url + service_role_key)
  2. Connecter deux comptes (client + worker) sur deux devices
  3. Créer une demande côté client → le worker doit recevoir un push "Nouvelle demande"
  4. Worker accepte → le client doit recevoir un push "Demande acceptée"

- [ ] **Test manuel Phase 4** — Simulateur
  1. Worker → EditWorkerProfileScreen : tapper l'avatar → galerie s'ouvre
  2. Sélectionner une photo → avatar mis à jour
  3. Tapper CityPickerField → modal de sélection de ville s'ouvre, choix visible
  4. Tapper "Ajouter un document d'identité" → ActionSheet (iOS) / Alert (Android), photo uploadée
  5. SignupWorkerScreen : le picker ville remplace le TextInput libre
