# Design — Fonctionnalités de base MVP (interconnexion complète)

**Date :** 2026-05-31  
**Scope :** 4 phases pour connecter tous les points encore mock/manquants du cycle de mission  
**Hors scope :** Intégration Djomy (plan séparé existant)

---

## Contexte

L'app WalyConnect est structurée en dual-mode : chaque hook vérifie `hasSupabaseConfig && user` avant d'appeler Supabase, sinon retourne des données `fixedXxx` de `fixtures.ts`. Ce fallback demo est intentionnel et n'est pas à supprimer.

L'audit du 2026-05-31 a révélé que ~80% des hooks sont déjà câblés côté Supabase. Il reste 4 blocs fonctionnels à implémenter pour un cycle de mission complet de bout en bout :

1. GPS worker en mission → carte client temps réel
2. Notation après mission → fermeture propre du cycle
3. Push notifications → alertes background
4. Profil complet → upload avatar/identité + CityPicker sur worker

---

## Phase 1 — GPS worker en mission

### Objectif
Le worker publie sa position GPS toutes les 30s quand il a une mission active. Le client voit le worker bouger sur la carte de `MissionTrackingScreen`. `NearbyMapScreen` affiche de vrais marqueurs plutôt que des coords fictives.

### Architecture

**Hook `useWorkerLocationBroadcast`**  
`src/features/worker/hooks/useWorkerLocationBroadcast.ts`

- Prend `missionId: string | undefined` et `missionStatus: string | undefined`
- Active le watch uniquement quand `missionStatus` est dans `['accepted', 'en_route', 'arrived', 'in_progress']`
- Utilise `Location.watchPositionAsync({ accuracy: Balanced, timeInterval: 30_000, distanceInterval: 20 })`
- À chaque position : `supabase.from("worker_profiles").update({ last_location: "SRID=4326;POINT(lng lat)" }).eq("user_id", user.id)`
- Cleanup : `subscription.remove()` au unmount ou quand le statut sort des statuts actifs
- Intégré dans `WorkerRequestDetailScreen` (écran principal du worker en mission)

**Mise à jour RPC `find_available_workers`**  
Migration SQL : ajouter `worker_lat` et `worker_lng` aux colonnes retournées via `ST_Y(wp.last_location)` / `ST_X(wp.last_location)`.

**Type `WorkerPreview`**  
Ajouter `latitude?: number` et `longitude?: number` (optionnels).

**`NearbyMapScreen`**  
Utiliser `worker.latitude/longitude` pour les marqueurs quand disponibles. Fallback sur `DEMO_COORDS[worker.id]` en mode démo.

### Flux de données
```
Worker device → watchPositionAsync (30s)
  → worker_profiles.last_location (PostGIS)
    → get_mission_tracking RPC (poll 15s, client)
      → MissionTrackingScreen carte
    → find_available_workers RPC
      → NearbyMapScreen marqueurs
```

### Gestion d'erreur
- Permission GPS refusée par le worker → silencieux, pas de broadcast, la mission continue
- Erreur Supabase update → log console, retry au prochain interval (pas de retry manuel)

---

## Phase 2 — Clôture de mission & notation

### Objectif
Le client note le worker 1–5 étoiles juste après avoir validé le travail. Non bloquant (skip possible). La note met à jour `worker_profiles.rating` et `completed_jobs`.

### Architecture

**Migration `mission_ratings`**
```sql
create table public.mission_ratings (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references public.service_requests(id) on delete cascade,
  rater_id    uuid not null references auth.users(id),
  ratee_id    uuid not null references auth.users(id),
  rating      smallint not null check (rating between 1 and 5),
  created_at  timestamptz not null default now(),
  unique (request_id, rater_id)
);
```

Trigger `after insert on mission_ratings` : recalcule `worker_profiles.rating` (avg) et incrémente `completed_jobs` pour `ratee_id`.

**RPC `submit_rating(p_request_id uuid, p_rating smallint)`**  
Security definer. Vérifie que `auth.uid() = client_id` sur la `service_request`. Insère dans `mission_ratings`. Passe le statut de la demande à `closed`.

**Hook `useSubmitRating`**  
`src/features/client/hooks/useSubmitRating.ts`  
Mutation qui appelle la RPC. `onSuccess` invalide `["missionHistory"]` et `["mission-tracking", requestId]`.

**Composant `RatingModal`**  
`src/shared/components/RatingModal.tsx`  
- Props : `visible`, `onSubmit(rating: number)`, `onSkip`, `workerName`
- 5 étoiles `Ionicons star/star-outline`, tap-to-select
- Boutons "Valider" (disabled tant que 0 étoiles) + "Ignorer"
- Pas de champ texte

**Intégration `MissionTrackingScreen`**  
Après que le client appuie sur "Valider le travail" (transition `worker_done → client_confirmed`) : afficher `RatingModal`. Soumission ou skip → naviguer vers `ClientMissions` et invalider les queries.

### Flux
```
Client: "Valider le travail"
  → useUpdateMissionStatus(client_confirmed)
  → RatingModal s'ouvre
  → useSubmitRating(requestId, rating) [ou skip]
    → submit_rating RPC
      → mission_ratings INSERT
        → trigger → worker_profiles.rating recalculé
      → service_request.status = 'closed'
  → navigate ClientMissions
```

**Cas skip :** si l'utilisateur appuie sur "Ignorer", appeler `useUpdateMissionStatus(closed)` directement (sans passer par la RPC `submit_rating`) puis naviguer. Le statut `closed` est ainsi atteint dans les deux cas.

---

## Phase 3 — Push notifications (Expo)

### Objectif
L'utilisateur reçoit une notification push même quand l'app est en arrière-plan ou fermée. Réutilise l'infrastructure `notifications` existante.

### Architecture

**Hook `useRegisterPushToken`**  
`src/core/notifications/useRegisterPushToken.ts`

- Appelé dans `AppProviders` quand `user` est non-null
- Demande `Notifications.requestPermissionsAsync()`
- Si accordé : `Notifications.getExpoPushTokenAsync({ projectId: Constants.expoConfig.extra.eas.projectId })`
- Compare avec `profiles.expo_push_token` actuel (query) ; si différent → `supabase.from("profiles").update({ expo_push_token: token })`
- Silencieux si permission refusée (no-op)
- iOS uniquement : configure `setNotificationChannelAsync` au préalable pour Android

**Edge Function `send-push`**  
`supabase/functions/send-push/index.ts`

```
POST { user_id, title, body, data? }
→ SELECT expo_push_token FROM profiles WHERE user_id = $1
→ POST https://exp.host/--/api/v2/push/send
→ Si réponse DeviceNotRegistered : UPDATE profiles SET expo_push_token = null
```

Authentification : appel interne uniquement via `service_role` key (pas d'auth user requise).

**Migration — trigger sur `notifications` INSERT**

Le trigger utilise `pg_net` pour appeler l'Edge Function. La `service_role` key ne doit **pas** être stockée en clair dans le SQL : elle est stockée dans Supabase Vault (`vault.secrets`) et lue via `vault.decrypted_secrets`. Le `project_url` est stocké de la même façon.

Étapes de setup (une fois, dans le dashboard Supabase) :
1. Créer un secret Vault `supabase_url` = `https://pphizrxhrebhtnntdgtj.supabase.co`
2. Créer un secret Vault `service_role_key` = `[clé depuis Project Settings > API]`

Le trigger lit ces secrets via `select decrypted_secret from vault.decrypted_secrets where name = '...'`.

```sql
create or replace function public.notify_push_on_notification()
returns trigger as $$
declare
  v_url  text;
  v_key  text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'supabase_url';
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'service_role_key';
  perform net.http_post(
    url     := v_url || '/functions/v1/send-push',
    body    := jsonb_build_object('user_id', new.user_id, 'title', new.title, 'body', new.body, 'data', new.data)::text,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key)
  );
  return new;
end;
$$ language plpgsql security definer set search_path = public, vault;

create trigger on_notification_created
  after insert on public.notifications
  for each row execute function public.notify_push_on_notification();
```

`pg_net` est déjà activé sur Supabase. L'appel est asynchrone non-bloquant.

### Événements couverts (sans modification des triggers existants)
- Worker : nouvelle demande assignée
- Client : worker a accepté / tous ont refusé
- Tout futur INSERT dans `notifications` déclenche automatiquement le push

### Gestion d'erreur
- `net.http_post` est asynchrone non-bloquant : une erreur de livraison push ne fait pas échouer la transaction DB
- Token expiré → effacé automatiquement par l'Edge Function

---

## Phase 4 — Profil complet

### Objectif
`EditWorkerProfileScreen` atteint parité avec `EditProfileScreen` (avatar, ville, identité). `SignupWorkerScreen` utilise `CityPickerField`. Les buckets Storage sont vérifiés.

### Modifications

**`EditWorkerProfileScreen`**
1. Ajouter en haut un bouton avatar circulaire avec `useAvatarUpload` (même pattern que `EditProfileScreen`)
2. Remplacer le `TextInput` de `base_city` par `CityPickerField`
3. Ajouter une section "Pièce d'identité" en bas :
   - Bouton "Ajouter un document" → `useIdDocumentUpload`
   - Si `workerProfile.identity_document_url` est non-null : afficher "Document soumis ✓"
   - Badge `verification_status` : `En attente` (orange) / `Vérifiée` (vert) / `Rejetée` (rouge)

**`SignupWorkerScreen`**
- Identifier le champ ville (TextInput libre) → remplacer par `CityPickerField`

**Buckets Supabase Storage**
- `avatars` : bucket public, RLS `INSERT/UPDATE` pour owner uniquement (`auth.uid()::text = name`)
- `identity-documents` : bucket privé, RLS `INSERT/UPDATE` owner + `SELECT` service_role uniquement

Ces buckets doivent exister dans le projet Supabase — à créer manuellement ou via migration si absents.

---

## Récapitulatif des livrables

| Phase | Fichiers nouveaux | Fichiers modifiés | Migration |
|-------|-------------------|-------------------|-----------|
| 1 — GPS | `useWorkerLocationBroadcast.ts` | `WorkerPreview` type, `NearbyMapScreen`, `WorkerRequestDetailScreen` | `find_available_workers` RPC update |
| 2 — Notation | `useSubmitRating.ts`, `RatingModal.tsx` | `MissionTrackingScreen` | `mission_ratings` table + trigger + RPC |
| 3 — Push | `useRegisterPushToken.ts`, `send-push/index.ts` | `AppProviders` | trigger `on_notification_created` |
| 4 — Profil | — | `EditWorkerProfileScreen`, `SignupWorkerScreen` | vérification buckets Storage |

## Dépendances entre phases

- Phase 1 peut être développée indépendamment
- Phase 2 peut être développée indépendamment
- Phase 3 peut être développée indépendamment
- Phase 4 peut être développée indépendamment
- Toutes sont non-bloquantes entre elles : l'app reste fonctionnelle pendant le déploiement progressif
