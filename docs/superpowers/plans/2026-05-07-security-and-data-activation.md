# Security Hardening & Data Layer Activation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer toutes les données mockées par de vraies données Supabase, activer le tracking GPS des workers, et corriger les 7 lacunes de sécurité identifiées (account_type immuable, stockage avatars restreint, badges prestataires non vérifiés, validation Zod sur les formulaires).

**Architecture:** La couche données est activée hook par hook — chaque hook possède déjà un fallback fixture, on remplace le chemin Supabase vide par une vraie requête. La sécurité est renforcée via une migration SQL unique (trigger d'immuabilité, RPC `update_worker_location`, RPC `find_available_workers` amélioré, politiques Storage). La validation côté client utilise Zod pour les formulaires d'onboarding.

**Tech Stack:** Expo SDK 55, React Native 0.83.6, Supabase JS v2, TanStack Query v5, expo-location (déjà installé), Zod v4, PostGIS (Supabase extension)

---

## File Map

### Create
- `src/features/worker/hooks/useWorkerLocationSync.ts` — surveille la position GPS et sync vers `worker_profiles.last_location` via RPC
- `supabase/migrations/202605070001_security_hardening.sql` — trigger account_type immuable, RPC update_worker_location, RPC find_available_workers (catégorie optionnelle + headline + min_price + verification_status), politiques Storage avatars

### Modify
- `src/data/fixtures.ts` — ajouter `verificationStatus` optionnel à `WorkerPreview`
- `src/features/client/ClientHomeScreen.tsx` — supprimer flags hardcodés (`SHOW_ACTIVE_MISSION`, `HAS_UNREAD_NOTIFICATIONS`), bannière mission depuis `useMissionHistory`
- `src/features/client/hooks/useServiceCategories.ts` — requête Supabase `service_categories` avec fallback fixture
- `src/features/client/hooks/useNearbyWorkers.ts` — appeler RPC `find_available_workers` avec position GPS réelle
- `src/features/worker/WorkerHomeScreen.tsx` — intégrer `useWorkerLocationSync`
- `src/features/onboarding/PhoneEntryScreen.tsx` — validation Zod
- `src/features/onboarding/SignupClientScreen.tsx` — validation Zod
- `src/features/onboarding/SignupWorkerScreen.tsx` — validation Zod

---

## Task 1 : Migration SQL — sécurité

**Files:**
- Create: `supabase/migrations/202605070001_security_hardening.sql`

- [ ] **Step 1 : Créer le fichier de migration**

```sql
-- supabase/migrations/202605070001_security_hardening.sql

-- ── 1. account_type immuable après onboarding ──────────────────────────────
-- Empêche un utilisateur de changer son rôle client→worker via un UPDATE direct.
create or replace function public.guard_account_type_change()
returns trigger as $$
begin
  if old.onboarding_complete = true and new.account_type <> old.account_type then
    raise exception 'account_type cannot be changed after onboarding is complete';
  end if;
  return new;
end;
$$ language plpgsql set search_path = public;

drop trigger if exists no_account_type_change on public.profiles;
create trigger no_account_type_change
  before update on public.profiles
  for each row execute function public.guard_account_type_change();

-- ── 2. RPC update_worker_location ──────────────────────────────────────────
-- Évite de construire la géographie en WKT côté JS ; security definer pour
-- éviter l'exposition du type geography via PostgREST.
create or replace function public.update_worker_location(
  _lat double precision,
  _lng double precision
)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update public.worker_profiles
  set
    last_location = st_setsrid(st_makepoint(_lng, _lat), 4326)::geography,
    last_location_at = now()
  where user_id = auth.uid();
$$;

-- ── 3. find_available_workers — catégorie optionnelle + champs enrichis ────
-- Ancienne signature : (_category_id uuid, _lat, _lng, _radius_km)
-- Nouvelle signature : (_lat, _lng, _radius_km default 10, _category_id default null)
-- Nouveaux champs retournés : headline, min_price, verification_status
create or replace function public.find_available_workers(
  _lat double precision,
  _lng double precision,
  _radius_km integer default 10,
  _category_id uuid default null
)
returns table (
  worker_id uuid,
  full_name text,
  headline text,
  min_price numeric,
  rating numeric,
  completed_jobs integer,
  distance_m double precision,
  verification_status text
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    wp.user_id,
    p.full_name,
    wp.headline,
    wp.min_price,
    wp.rating,
    wp.completed_jobs,
    st_distance(
      wp.last_location,
      st_setsrid(st_makepoint(_lng, _lat), 4326)::geography
    ) as distance_m,
    wp.verification_status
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

-- ── 4. Storage avatars — créer le bucket + politiques ──────────────────────
-- Le bucket est public (lecture libre) mais l'écriture est restreinte au
-- propriétaire et aux extensions image seulement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,  -- 2 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Convention de nommage : le fichier s'appelle <user_id>.<ext> (pas de sous-dossier)
-- useAvatarUpload.ts : filePath = `${user.id}.${ext}`
drop policy if exists "Authenticated users upload their own avatar" on storage.objects;
create policy "Authenticated users upload their own avatar"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and starts_with(name, auth.uid()::text)
  );

drop policy if exists "Authenticated users update their own avatar" on storage.objects;
create policy "Authenticated users update their own avatar"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and starts_with(name, auth.uid()::text)
  );

drop policy if exists "Authenticated users delete their own avatar" on storage.objects;
create policy "Authenticated users delete their own avatar"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and starts_with(name, auth.uid()::text)
  );
```

- [ ] **Step 2 : Appliquer la migration sur le projet Supabase lié**

```bash
npx supabase db push
```

Résultat attendu : `Finished supabase db push.` sans erreur. Si le bucket `avatars` existe déjà, `on conflict` le met à jour proprement.

- [ ] **Step 3 : Vérifier que le trigger bloque la modification de rôle**

Dans le Dashboard Supabase → SQL Editor :
```sql
-- Simuler la tentative (remplacer <un_user_id> par un vrai ID avec onboarding_complete = true)
update public.profiles
set account_type = 'worker'
where user_id = '<un_user_id>' and onboarding_complete = true;
-- Attendu : ERROR: account_type cannot be changed after onboarding is complete
```

- [ ] **Step 4 : Commit**

```bash
rtk git add supabase/migrations/202605070001_security_hardening.sql
rtk git commit -m "feat(security): immutable account_type, update_worker_location RPC, enriched find_available_workers, avatars storage policies"
```

---

## Task 2 : WorkerPreview — ajouter verificationStatus

**Files:**
- Modify: `src/data/fixtures.ts`

- [ ] **Step 1 : Ajouter le champ `verificationStatus` au type `WorkerPreview`**

Dans [src/data/fixtures.ts](src/data/fixtures.ts), remplacer :

```ts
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
```

par :

```ts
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
  verificationStatus?: "pending" | "verified" | "rejected";
};
```

- [ ] **Step 2 : Vérifier que TypeScript accepte le changement**

```bash
npm run typecheck
```

Résultat attendu : 0 erreur (le champ est optionnel, les fixtures existantes sont inchangées).

- [ ] **Step 3 : Commit**

```bash
rtk git add src/data/fixtures.ts
rtk git commit -m "feat(types): add optional verificationStatus to WorkerPreview"
```

---

## Task 3 : Hook `useWorkerLocationSync`

**Files:**
- Create: `src/features/worker/hooks/useWorkerLocationSync.ts`

- [ ] **Step 1 : Créer le hook**

```ts
// src/features/worker/hooks/useWorkerLocationSync.ts
import { useEffect } from "react";
import * as Location from "expo-location";
import { useAuth } from "@/core/auth/AuthProvider";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

// Synchronise la position GPS du worker vers worker_profiles.last_location.
// N'est actif que si le worker est disponible (is_available = true).
export function useWorkerLocationSync(isAvailable: boolean) {
  const { user } = useAuth();

  useEffect(() => {
    if (!isAvailable || !user || !hasSupabaseConfig || !supabase) return;

    let subscription: Location.LocationSubscription | null = null;

    void (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 30_000,   // au maximum toutes les 30 s
          distanceInterval: 50,   // ou après 50 m de déplacement
        },
        async (loc) => {
          await supabase!.rpc("update_worker_location", {
            _lat: loc.coords.latitude,
            _lng: loc.coords.longitude,
          });
        }
      );
    })();

    return () => {
      subscription?.remove();
    };
  }, [isAvailable, user]);
}
```

- [ ] **Step 2 : Vérifier TypeScript**

```bash
npm run typecheck
```

Résultat attendu : 0 erreur.

- [ ] **Step 3 : Commit**

```bash
rtk git add src/features/worker/hooks/useWorkerLocationSync.ts
rtk git commit -m "feat(worker): useWorkerLocationSync — GPS sync via update_worker_location RPC"
```

---

## Task 4 : Intégrer `useWorkerLocationSync` dans `WorkerHomeScreen`

**Files:**
- Modify: `src/features/worker/WorkerHomeScreen.tsx`

- [ ] **Step 1 : Ajouter l'import et l'appel du hook**

Dans [src/features/worker/WorkerHomeScreen.tsx](src/features/worker/WorkerHomeScreen.tsx), ajouter l'import :

```ts
import { useWorkerLocationSync } from "@/features/worker/hooks/useWorkerLocationSync";
```

Puis, après la ligne `const isAvailable = workerProfile?.is_available ?? false;`, ajouter :

```ts
useWorkerLocationSync(isAvailable);
```

- [ ] **Step 2 : Vérifier TypeScript**

```bash
npm run typecheck
```

Résultat attendu : 0 erreur.

- [ ] **Step 3 : Commit**

```bash
rtk git add src/features/worker/WorkerHomeScreen.tsx
rtk git commit -m "feat(worker): activate GPS sync in WorkerHomeScreen"
```

---

## Task 5 : Connecter `useServiceCategories` à Supabase

**Files:**
- Modify: `src/features/client/hooks/useServiceCategories.ts`

- [ ] **Step 1 : Remplacer le hook**

Remplacer le contenu complet de [src/features/client/hooks/useServiceCategories.ts](src/features/client/hooks/useServiceCategories.ts) par :

```ts
import { useQuery } from "@tanstack/react-query";
import { fixedServiceCategories } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import type { ServiceCategory } from "@/shared/types/database";

export type { ServiceCategory };

export function useServiceCategories() {
  return useQuery<ServiceCategory[]>({
    queryKey: ["serviceCategories"],
    queryFn: async () => {
      if (!hasSupabaseConfig || !supabase) return fixedServiceCategories as ServiceCategory[];
      const { data, error } = await supabase
        .from("service_categories")
        .select("id, slug, name, description, icon, active, created_at")
        .eq("active", true)
        .order("name");
      if (error) throw error;
      return (data ?? fixedServiceCategories) as ServiceCategory[];
    },
    staleTime: Infinity,
  });
}
```

- [ ] **Step 2 : Vérifier TypeScript**

```bash
npm run typecheck
```

Résultat attendu : 0 erreur. `ClientHomeScreen` utilise `cat.id` comme `categoryId` dans la navigation — cela sera maintenant un UUID réel plutôt que le slug "plumbing".

- [ ] **Step 3 : Commit**

```bash
rtk git add src/features/client/hooks/useServiceCategories.ts
rtk git commit -m "feat(client): connect useServiceCategories to Supabase"
```

---

## Task 6 : Connecter `useNearbyWorkers` à Supabase (GPS + RPC)

**Files:**
- Modify: `src/features/client/hooks/useNearbyWorkers.ts`

- [ ] **Step 1 : Remplacer le hook**

Remplacer le contenu complet de [src/features/client/hooks/useNearbyWorkers.ts](src/features/client/hooks/useNearbyWorkers.ts) par :

```ts
import * as Location from "expo-location";
import { useQuery } from "@tanstack/react-query";
import { fixedNearbyWorkers, type WorkerPreview } from "@/data/fixtures";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type RpcRow = {
  worker_id: string;
  full_name: string;
  headline: string | null;
  min_price: number | null;
  rating: number;
  completed_jobs: number;
  distance_m: number;
  verification_status: string;
};

function toWorkerPreview(w: RpcRow): WorkerPreview {
  return {
    id: w.worker_id,
    name: w.full_name,
    trade: w.headline ?? "Prestataire",
    rating: w.rating,
    completedJobs: w.completed_jobs,
    distanceKm: Math.round((w.distance_m / 1000) * 10) / 10,
    // Estimation grossière : ~20 km/h en ville = 3 min/km
    etaMinutes: Math.max(1, Math.round(w.distance_m / 1000 * 3)),
    priceHint: w.min_price
      ? `À partir de ${w.min_price.toLocaleString("fr-FR")} GNF`
      : "Devis sur place",
    available: true,
    verificationStatus: w.verification_status as WorkerPreview["verificationStatus"],
  };
}

export function useNearbyWorkers(categoryId?: string) {
  return useQuery<WorkerPreview[]>({
    queryKey: ["workers", "nearby", categoryId ?? "all"],
    queryFn: async () => {
      if (!hasSupabaseConfig || !supabase) {
        return fixedNearbyWorkers.filter((w) => w.available);
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        return fixedNearbyWorkers.filter((w) => w.available);
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const params: Record<string, unknown> = {
        _lat: loc.coords.latitude,
        _lng: loc.coords.longitude,
        _radius_km: 15,
      };
      if (categoryId) params._category_id = categoryId;

      const { data, error } = await supabase.rpc("find_available_workers", params);
      if (error) throw error;
      return ((data ?? []) as RpcRow[]).map(toWorkerPreview);
    },
    staleTime: 30_000,
  });
}
```

- [ ] **Step 2 : Vérifier TypeScript**

```bash
npm run typecheck
```

Résultat attendu : 0 erreur.

- [ ] **Step 3 : Commit**

```bash
rtk git add src/features/client/hooks/useNearbyWorkers.ts
rtk git commit -m "feat(client): connect useNearbyWorkers to find_available_workers RPC with GPS"
```

---

## Task 7 : Badge "Non vérifié" + suppression des flags hardcodés dans `ClientHomeScreen`

**Files:**
- Modify: `src/features/client/ClientHomeScreen.tsx`

Cette tâche fait deux choses liées à l'affichage dans le même composant :
1. Supprimer `SHOW_ACTIVE_MISSION = true` / `HAS_UNREAD_NOTIFICATIONS = true`
2. Ajouter le badge "Non vérifié" sur les cards worker

- [ ] **Step 1 : Supprimer les deux constantes hardcodées et ajouter la logique de mission active**

Dans [src/features/client/ClientHomeScreen.tsx](src/features/client/ClientHomeScreen.tsx) :

**Supprimer les deux lignes :**
```ts
const HAS_UNREAD_NOTIFICATIONS = true;
const SHOW_ACTIVE_MISSION = true;
```

**Ajouter l'import `useMissionHistory` après les autres imports de hooks :**
```ts
import { useMissionHistory } from "@/features/client/hooks/useMissionHistory";
```

**Ajouter dans le corps du composant `ClientHomeScreen`, après la ligne `const { data: profile } = useProfile();` :**
```ts
const ACTIVE_STATUSES = ["accepted", "en_route", "arrived", "in_progress", "worker_done"];
const { data: missionHistory } = useMissionHistory();
const activeMission = (missionHistory ?? []).find((m) => ACTIVE_STATUSES.includes(m.status));
const HAS_UNREAD_NOTIFICATIONS = false;
```

- [ ] **Step 2 : Remplacer le bloc de la bannière mission**

Remplacer le bloc :
```tsx
{/* Active mission banner */}
{SHOW_ACTIVE_MISSION && (
  <Pressable
    style={({ pressed }) => [
      styles.missionBanner,
      { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
      pressed && styles.pressed,
    ]}
    onPress={() => navigation.navigate("MissionTracking", { source: "client" })}
  >
    <View style={[styles.missionBannerIcon, { backgroundColor: colors.surface }]}>
      <Ionicons name="briefcase" size={18} color={colors.primary} />
    </View>
    <View style={styles.missionBannerCopy}>
      <Text style={[styles.missionBannerLabel, { color: colors.primary }]}>Mission en cours</Text>
      <Text style={[styles.missionBannerSub, { color: colors.textSecondary }]} numberOfLines={1}>
        {fixedActiveMission.workerName} · {fixedActiveMission.status === "en_route" ? "En route" : "En cours"} · {fixedActiveMission.etaMinutes} min
      </Text>
    </View>
    <Ionicons name="chevron-forward" size={16} color={colors.primary} />
  </Pressable>
)}
```

par :
```tsx
{/* Active mission banner */}
{activeMission && (
  <Pressable
    style={({ pressed }) => [
      styles.missionBanner,
      { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
      pressed && styles.pressed,
    ]}
    onPress={() => navigation.navigate("MissionTracking", { source: "client" })}
  >
    <View style={[styles.missionBannerIcon, { backgroundColor: colors.surface }]}>
      <Ionicons name="briefcase" size={18} color={colors.primary} />
    </View>
    <View style={styles.missionBannerCopy}>
      <Text style={[styles.missionBannerLabel, { color: colors.primary }]}>Mission en cours</Text>
      <Text style={[styles.missionBannerSub, { color: colors.textSecondary }]} numberOfLines={1}>
        {activeMission.title} · {activeMission.status === "en_route" ? "En route" : "En cours"}
      </Text>
    </View>
    <Ionicons name="chevron-forward" size={16} color={colors.primary} />
  </Pressable>
)}
```

- [ ] **Step 3 : Supprimer l'import `fixedActiveMission` devenu inutile**

Retirer `fixedActiveMission` de la ligne d'import dans `ClientHomeScreen.tsx` :

```ts
// Avant
import { fixedActiveMission } from "@/data/fixtures";

// Après — supprimer cette ligne entièrement
```

- [ ] **Step 4 : Ajouter le badge "Non vérifié" dans les worker cards**

Dans le bloc de rendu des workers (`availableWorkers.map(...)`), dans la `View style={styles.workerRight}`, ajouter le badge sous `workerPrice` :

```tsx
<View style={styles.workerRight}>
  <Text style={[styles.workerPrice, { color: colors.text }]}>{worker.priceHint}</Text>
  {worker.verificationStatus === "pending" && (
    <StatusPill label="Non vérifié" variant="warning" />
  )}
  <Ionicons name="chevron-forward" color={colors.textTertiary} size={16} />
</View>
```

- [ ] **Step 5 : Vérifier TypeScript**

```bash
npm run typecheck
```

Résultat attendu : 0 erreur. Si une erreur signale `fixedActiveMission` non défini, vérifier que l'import a bien été supprimé.

- [ ] **Step 6 : Commit**

```bash
rtk git add src/features/client/ClientHomeScreen.tsx
rtk git commit -m "feat(client): real active mission banner, no more hardcoded flags, unverified worker badge"
```

---

## Task 8 : Validation Zod — `PhoneEntryScreen`

**Files:**
- Modify: `src/features/onboarding/PhoneEntryScreen.tsx`

- [ ] **Step 1 : Ajouter l'import Zod**

En haut de [src/features/onboarding/PhoneEntryScreen.tsx](src/features/onboarding/PhoneEntryScreen.tsx), ajouter :

```ts
import { z } from "zod";
```

- [ ] **Step 2 : Définir le schéma de validation**

Après les imports, avant la fonction `formatPhone`, ajouter :

```ts
const phoneSchema = z.string()
  .regex(/^\d{9}$/, "Le numéro doit contenir exactement 9 chiffres (ex : 6XX XX XX XX)");
```

- [ ] **Step 3 : Remplacer `handleSend` par une version avec validation Zod**

Remplacer la fonction `handleSend` existante :

```ts
const handleSend = () => {
  const phone = `+224${digits}`;
  requestOtp.mutate(
    { phone },
    { onSuccess: () => navigation.navigate("OtpVerify", { phone }) }
  );
};
```

par :

```ts
const [validationError, setValidationError] = useState<string | null>(null);

const handleSend = () => {
  setValidationError(null);
  const result = phoneSchema.safeParse(digits);
  if (!result.success) {
    setValidationError(result.error.errors[0].message);
    return;
  }
  const phone = `+224${digits}`;
  requestOtp.mutate(
    { phone },
    { onSuccess: () => navigation.navigate("OtpVerify", { phone }) }
  );
};
```

Note : `useState` est déjà importé. Retirer le `useState<string>` existant de `validationError` si tu l'ajoutes ici (il n'existait pas avant, c'est un ajout).

- [ ] **Step 4 : Afficher l'erreur de validation**

Dans le JSX, le bloc d'erreur existant affiche `requestOtp.error`. Remplacer :

```tsx
{requestOtp.error ? (
  <Text style={styles.errorText}>{requestOtp.error.message}</Text>
) : null}
```

par :

```tsx
{(validationError ?? requestOtp.error?.message) ? (
  <Text style={styles.errorText}>{validationError ?? requestOtp.error?.message}</Text>
) : null}
```

- [ ] **Step 5 : Simplifier la condition `disabled` sur le bouton**

Le bouton est déjà `disabled={digits.length < 9}`. Garder tel quel — Zod double-vérifie le format au moment de la soumission.

- [ ] **Step 6 : Vérifier TypeScript**

```bash
npm run typecheck
```

Résultat attendu : 0 erreur.

- [ ] **Step 7 : Commit**

```bash
rtk git add src/features/onboarding/PhoneEntryScreen.tsx
rtk git commit -m "feat(onboarding): Zod validation on PhoneEntryScreen"
```

---

## Task 9 : Validation Zod — `SignupClientScreen`

**Files:**
- Modify: `src/features/onboarding/SignupClientScreen.tsx`

- [ ] **Step 1 : Ajouter l'import Zod**

En haut de [src/features/onboarding/SignupClientScreen.tsx](src/features/onboarding/SignupClientScreen.tsx), ajouter :

```ts
import { z } from "zod";
```

- [ ] **Step 2 : Définir le schéma de validation après les imports**

const isValidEmailOrEmpty = (v: string) => {
  const t = v.trim();
  return t === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
};

const signupClientSchema = z.object({
  fullName: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères"),
  city: z.string().trim().optional(),
  email: z.string().refine(isValidEmailOrEmpty, "Adresse e-mail invalide"),
});
```

- [ ] **Step 3 : Remplacer le bloc de validation dans `handleSubmit`**

Dans `handleSubmit`, remplacer :

```ts
if (!fullName.trim()) {
  setError("Veuillez entrer votre nom complet.");
  return;
}
```

par :

```ts
const validation = signupClientSchema.safeParse({ fullName, city, email });
if (!validation.success) {
  setError(validation.error.errors[0].message);
  return;
}
```

- [ ] **Step 4 : Utiliser les valeurs validées pour l'appel Supabase**

Toujours dans `handleSubmit`, remplacer les champs envoyés à Supabase :

```ts
const { error: dbError } = await supabase
  .from("profiles")
  .update({
    full_name: fullName.trim(),
    account_type: "client",
    phone: user.phone ?? null,
    city: city.trim() || null,
    email: email.trim() || null,
    onboarding_complete: true,
  })
  .eq("user_id", user.id);
```

par (utilise `validation.data` si disponible — le safeParse est fait avant le guard Supabase, donc on doit stocker le résultat) :

```ts
const validation = signupClientSchema.safeParse({ fullName, city, email });
if (!validation.success) {
  setError(validation.error.errors[0].message);
  return;
}
// ... guard Supabase + user ...
const { error: dbError } = await supabase
  .from("profiles")
  .update({
    full_name: validation.data.fullName,
    account_type: "client",
    phone: user.phone ?? null,
    city: validation.data.city ?? null,
    email: validation.data.email ?? null,
    onboarding_complete: true,
  })
  .eq("user_id", user.id);
```

Restructurer `handleSubmit` pour que la validation Zod soit en premier, avant les guards `hasSupabaseConfig` / `user` :

```ts
const handleSubmit = async () => {
  setError(null);

  const validation = signupClientSchema.safeParse({ fullName, city, email });
  if (!validation.success) {
    setError(validation.error.errors[0].message);
    return;
  }

  if (!hasSupabaseConfig || !supabase) {
    setError("Non disponible en mode démo.");
    return;
  }
  if (!user) {
    console.error("[SignupClientScreen] handleSubmit called with no authenticated user");
    return;
  }

  setLoading(true);
  try {
    const { error: dbError } = await supabase
      .from("profiles")
      .update({
        full_name: validation.data.fullName,
        account_type: "client",
        phone: user.phone ?? null,
        city: validation.data.city?.trim() || null,
        email: validation.data.email?.trim() || null,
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
```

- [ ] **Step 5 : Vérifier TypeScript**

```bash
npm run typecheck
```

Résultat attendu : 0 erreur.

- [ ] **Step 6 : Commit**

```bash
rtk git add src/features/onboarding/SignupClientScreen.tsx
rtk git commit -m "feat(onboarding): Zod validation on SignupClientScreen"
```

---

## Task 10 : Validation Zod — `SignupWorkerScreen`

**Files:**
- Modify: `src/features/onboarding/SignupWorkerScreen.tsx`

- [ ] **Step 1 : Ajouter l'import Zod**

En haut de [src/features/onboarding/SignupWorkerScreen.tsx](src/features/onboarding/SignupWorkerScreen.tsx), ajouter :

```ts
import { z } from "zod";
```

- [ ] **Step 2 : Définir le schéma après les imports**

```ts
const isValidEmailOrEmpty = (v: string) => {
  const t = v.trim();
  return t === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
};

const signupWorkerSchema = z.object({
  fullName: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères"),
  trade: z.string().trim().min(2, "La spécialité doit contenir au moins 2 caractères"),
  city: z.string().trim().min(2, "Veuillez indiquer votre ville"),
  email: z.string().refine(isValidEmailOrEmpty, "Adresse e-mail invalide"),
});
```

- [ ] **Step 3 : Remplacer `handleSubmit` complet**

```ts
const handleSubmit = async () => {
  setError(null);

  const validation = signupWorkerSchema.safeParse({ fullName, trade, city, email });
  if (!validation.success) {
    setError(validation.error.errors[0].message);
    return;
  }

  if (!hasSupabaseConfig || !supabase) {
    setError("Non disponible en mode démo.");
    return;
  }
  if (!user) {
    console.error("[SignupWorkerScreen] handleSubmit called with no authenticated user");
    return;
  }

  setLoading(true);
  try {
    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        full_name: validation.data.fullName,
        account_type: "worker",
        phone: user.phone ?? null,
        city: validation.data.city,
        email: validation.data.email ?? null,
        onboarding_complete: true,
      })
      .eq("user_id", user.id);
    if (profileError) throw profileError;

    const { error: wpError } = await supabase.from("worker_profiles").upsert(
      {
        user_id: user.id,
        headline: validation.data.trade,
        is_available: false,
        verification_status: "pending",
      },
      { onConflict: "user_id" }
    );
    if (wpError) console.warn("[SignupWorkerScreen] worker_profiles upsert:", wpError.message);

    markOnboardingComplete();
  } catch (e) {
    setError(e instanceof Error ? e.message : "Erreur lors de la création du profil.");
  } finally {
    setLoading(false);
  }
};
```

- [ ] **Step 4 : Vérifier TypeScript**

```bash
npm run typecheck
```

Résultat attendu : 0 erreur.

- [ ] **Step 5 : Commit**

```bash
rtk git add src/features/onboarding/SignupWorkerScreen.tsx
rtk git commit -m "feat(onboarding): Zod validation on SignupWorkerScreen"
```

---

## Récapitulatif des lacunes résolues

| Lacune | Solution | Tâche |
|--------|----------|-------|
| `account_type` mutable par l'utilisateur | Trigger DB qui bloque la modification après `onboarding_complete = true` | Task 1 |
| Workers non vérifiés sans indication visuelle | Badge "Non vérifié" (warning pill) sur les cards | Task 7 |
| `SHOW_ACTIVE_MISSION = true` hardcodé | Dérivé de `useMissionHistory` (statuts actifs) | Task 7 |
| `HAS_UNREAD_NOTIFICATIONS = true` hardcodé | Mis à `false` (pas de table notifications) | Task 7 |
| Pas de tracking GPS worker | `useWorkerLocationSync` + RPC `update_worker_location` | Tasks 3 & 4 |
| `find_available_workers` sans vraies coordonnées | Appel RPC avec GPS réel via `expo-location` | Task 6 |
| Bucket `avatars` sans restriction d'accès en écriture | Politiques Storage : upload restreint au propriétaire, MIME/taille limités | Task 1 |
| Validation formulaires (injection / données invalides) | Zod sur PhoneEntry, SignupClient, SignupWorker | Tasks 8, 9, 10 |

## Actions manuelles requises (non automatisables via migration)

- **Rate limiting OTP** : Supabase Dashboard → Authentication → Rate Limits → abaisser "OTP" à 3 tentatives / 10 minutes
- **Activer le hook SMS** : Supabase Dashboard → Authentication → Hooks → SMS → pointer vers `sms-hook` Edge Function avec le secret `SEND_SMS_HOOK_SECRET`
- **Variables Edge Function** : Dashboard → Edge Functions → `sms-hook` → Secrets : `NIMBA_SERVICE_ID`, `NIMBA_SECRET_TOKEN`, `NIMBA_SENDER_NAME`
