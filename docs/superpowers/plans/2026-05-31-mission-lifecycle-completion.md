# Mission Lifecycle Completion — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corriger toutes les incohérences du cycle de vie des missions — machine à états, timeouts, annulations, abandons, litiges, conservation des messages, relance de recherche.

**Architecture:** Sprint 1 (critique) : machine à états DB via RPC `transition_mission_status` qui remplace les directs `UPDATE` non gardés. Sprint 2 (important) : timeouts pg_cron + UX cancel/abandon/dispute. Sprint 3 (moyen) : conservation des messages, relance de recherche, correction des stats en litige.

**Tech Stack:** Supabase PostgreSQL (pg_cron, PL/pgSQL, RLS), React Native / Expo 55, TanStack Query, MCP Supabase pour les migrations.

---

## Fichiers touchés

### Sprint 1 — Machine à états
| Action | Fichier |
|--------|---------|
| Créer | `supabase/migrations/202605310005_mission_state_machine.sql` |
| Modifier | `src/features/client/hooks/useUpdateMissionStatus.ts` |
| Modifier | `src/features/client/hooks/useServiceRequest.ts` (useCancelRequest) |

### Sprint 2 — Timeouts + UX
| Action | Fichier |
|--------|---------|
| Créer | `supabase/migrations/202605310006_mission_timeouts_cron.sql` |
| Modifier | `src/features/client/MissionTrackingScreen.tsx` |

### Sprint 3 — Conservation + Retry + Stats
| Action | Fichier |
|--------|---------|
| Créer | `supabase/migrations/202605310007_mission_cleanup_fixes.sql` |
| Créer | `src/features/client/hooks/useRetryServiceRequest.ts` |
| Modifier | `src/features/client/ClientMissionsScreen.tsx` |

---

## Sprint 1 — Critique (Bloquant)

### Task 1 : Migration — machine à états + correction trigger earning

**Files:**
- Créer : `supabase/migrations/202605310005_mission_state_machine.sql`

- [ ] **Créer la migration**

```sql
-- supabase/migrations/202605310005_mission_state_machine.sql
-- Remplace les UPDATE directs non gardés sur service_requests par une RPC
-- qui valide les transitions autorisées selon le rôle (client / worker).
-- Corrige aussi le trigger earning pour gérer worker_done → closed (auto-close).

-- ── 1. RPC transition_mission_status ─────────────────────────────────────────
create or replace function public.transition_mission_status(
  p_request_id uuid,
  p_new_status  text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_id uuid := auth.uid();
  v_req       record;
  v_role      text;
begin
  select * into v_req
  from   public.service_requests
  where  id = p_request_id;

  if v_req is null then
    raise exception 'Mission introuvable';
  end if;

  -- Déterminer le rôle de l'appelant
  if v_caller_id = v_req.client_id then
    v_role := 'client';
  elsif v_caller_id = v_req.assigned_worker_id then
    v_role := 'worker';
  else
    raise exception 'Non autorisé';
  end if;

  -- ── Validation des transitions ──────────────────────────────────────────────
  if v_role = 'client' then
    case p_new_status
      when 'cancelled' then
        if v_req.status not in (
          'searching','proposed','accepted','en_route','arrived','in_progress','worker_done'
        ) then
          raise exception 'Annulation impossible depuis l''état %', v_req.status;
        end if;
      when 'client_confirmed' then
        if v_req.status <> 'worker_done' then
          raise exception 'Validation impossible : le prestataire n''a pas encore terminé';
        end if;
      when 'closed' then
        if v_req.status <> 'client_confirmed' then
          raise exception 'Clôture impossible depuis l''état %', v_req.status;
        end if;
      when 'disputed' then
        if v_req.status not in (
          'accepted','en_route','arrived','in_progress','worker_done'
        ) then
          raise exception 'Litige impossible depuis l''état %', v_req.status;
        end if;
      else
        raise exception 'Transition % non autorisée pour le client', p_new_status;
    end case;

  elsif v_role = 'worker' then
    case p_new_status
      when 'en_route' then
        if v_req.status <> 'accepted' then
          raise exception 'Impossible : statut actuel = %', v_req.status;
        end if;
      when 'arrived' then
        if v_req.status <> 'en_route' then
          raise exception 'Impossible : statut actuel = %', v_req.status;
        end if;
      when 'in_progress' then
        if v_req.status <> 'arrived' then
          raise exception 'Impossible : statut actuel = %', v_req.status;
        end if;
      when 'worker_done' then
        if v_req.status <> 'in_progress' then
          raise exception 'Impossible : statut actuel = %', v_req.status;
        end if;
      when 'cancelled' then
        if v_req.status not in ('accepted','en_route','arrived','in_progress') then
          raise exception 'Abandon impossible depuis l''état %', v_req.status;
        end if;
      when 'disputed' then
        if v_req.status not in ('in_progress','worker_done') then
          raise exception 'Litige impossible depuis l''état %', v_req.status;
        end if;
      else
        raise exception 'Transition % non autorisée pour le prestataire', p_new_status;
    end case;
  end if;

  -- ── Appliquer le changement ────────────────────────────────────────────────
  update public.service_requests
  set
    status              = p_new_status::public.service_request_status,
    worker_validated_at = case when p_new_status = 'worker_done'       then now() else worker_validated_at end,
    client_validated_at = case when p_new_status = 'client_confirmed'   then now() else client_validated_at end,
    closed_at           = case when p_new_status in ('closed','cancelled','disputed') then now() else closed_at end,
    updated_at          = now()
  where id = p_request_id;

  -- ── Effets de bord : notifications ────────────────────────────────────────
  if p_new_status = 'cancelled' then
    if v_role = 'client' and v_req.assigned_worker_id is not null then
      -- Annuler tous les assignments en attente
      update public.request_assignments
      set status = 'cancelled'
      where request_id = p_request_id
        and status in ('proposed','available','accepted');
      -- Notifier le worker
      insert into public.notifications (user_id, type, title, body, data)
      values (
        v_req.assigned_worker_id, 'mission',
        'Mission annulée',
        'Le client a annulé la demande.',
        jsonb_build_object('request_id', p_request_id)
      );
    elsif v_role = 'worker' then
      -- Abandon worker : annuler son assignment + notifier le client
      update public.request_assignments
      set status = 'cancelled'
      where request_id = p_request_id and worker_id = v_caller_id;
      insert into public.notifications (user_id, type, title, body, data)
      values (
        v_req.client_id, 'mission',
        'Mission abandonnée',
        'Le prestataire a quitté la mission.',
        jsonb_build_object('request_id', p_request_id)
      );
    end if;

  elsif p_new_status = 'disputed' then
    declare
      v_notify uuid;
    begin
      v_notify := case
        when v_role = 'client' then v_req.assigned_worker_id
        else v_req.client_id
      end;
      if v_notify is not null then
        insert into public.notifications (user_id, type, title, body, data)
        values (
          v_notify, 'mission',
          'Litige signalé',
          'Un problème a été signalé sur cette mission. Le support va intervenir.',
          jsonb_build_object('request_id', p_request_id)
        );
      end if;
    end;

  elsif p_new_status = 'worker_done' then
    insert into public.notifications (user_id, type, title, body, data)
    values (
      v_req.client_id, 'mission',
      'Travail terminé',
      'Le prestataire a terminé. Validez pour libérer le paiement.',
      jsonb_build_object('request_id', p_request_id)
    );

  elsif p_new_status = 'en_route' then
    insert into public.notifications (user_id, type, title, body, data)
    values (
      v_req.client_id, 'mission',
      'Prestataire en route',
      'Votre prestataire est en route.',
      jsonb_build_object('request_id', p_request_id)
    );
  end if;

end;
$$;

-- ── 2. Correction trigger earning : gérer worker_done → closed ───────────────
-- L'auto-close (pg_cron) passe directement worker_done → closed sans passer
-- par client_confirmed. On crée ET complète l'earning en une seule étape.
create or replace function public.handle_mission_earning()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_amount numeric;
begin
  if old.status = new.status or new.assigned_worker_id is null then
    return new;
  end if;

  -- client_confirmed → créer un earning pending
  if new.status = 'client_confirmed' and old.status <> 'client_confirmed' then
    v_amount := coalesce(new.final_price, new.estimated_price, 0);
    if v_amount > 0 then
      insert into public.wallet_transactions
        (worker_id, request_id, type, amount_gnf, status, label)
      values
        (new.assigned_worker_id, new.id, 'earning', v_amount, 'pending',
         coalesce(new.title, 'Mission'));
    end if;

  -- closed depuis client_confirmed → libérer l'earning pending
  elsif new.status = 'closed' and old.status = 'client_confirmed' then
    update public.wallet_transactions
       set status = 'completed', updated_at = now()
     where request_id = new.id
       and worker_id  = new.assigned_worker_id
       and type       = 'earning'
       and status     = 'pending';

  -- closed depuis worker_done (auto-close sans validation client)
  -- → créer ET compléter l'earning directement
  elsif new.status = 'closed' and old.status = 'worker_done' then
    v_amount := coalesce(new.final_price, new.estimated_price, 0);
    if v_amount > 0 then
      insert into public.wallet_transactions
        (worker_id, request_id, type, amount_gnf, status, label)
      values
        (new.assigned_worker_id, new.id, 'earning', v_amount, 'completed',
         coalesce(new.title, 'Mission'));
    end if;

  -- cancelled / disputed → annuler tout earning pending
  elsif new.status in ('cancelled', 'disputed') then
    update public.wallet_transactions
       set status = 'cancelled', updated_at = now()
     where request_id = new.id
       and worker_id  = new.assigned_worker_id
       and type       = 'earning'
       and status     = 'pending';
  end if;

  return new;
end;
$$;

-- Recréer le trigger (drop + create car la signature change pas, mais on veut s'assurer)
drop trigger if exists on_mission_status_change on public.service_requests;
create trigger on_mission_status_change
  after update on public.service_requests
  for each row execute function public.handle_mission_earning();
```

- [ ] **Appliquer la migration via MCP Supabase**

Utiliser l'outil MCP `mcp__plugin_supabase_supabase__apply_migration` avec :
- `project_id`: `pphizrxhrebhtnntdgtj`
- `name`: `mission_state_machine`
- `query`: le contenu SQL ci-dessus

Résultat attendu : succès sans erreur.

- [ ] **Commit**

```bash
rtk git add supabase/migrations/202605310005_mission_state_machine.sql
rtk git commit -m "feat(db): transition_mission_status RPC — state machine + earning trigger fix"
```

---

### Task 2 : Hooks — brancher sur la RPC de transition

**Files:**
- Modifier : `src/features/client/hooks/useUpdateMissionStatus.ts`
- Modifier : `src/features/client/hooks/useServiceRequest.ts`

- [ ] **Remplacer useUpdateMissionStatus**

Contenu complet du fichier `src/features/client/hooks/useUpdateMissionStatus.ts` :

```typescript
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useUpdateMissionStatus() {
  return useMutation({
    mutationFn: async ({
      requestId,
      status,
    }: {
      requestId: string;
      status: string;
    }) => {
      if (!hasSupabaseConfig || !supabase) return;
      const { error } = await supabase.rpc("transition_mission_status", {
        p_request_id: requestId,
        p_new_status: status,
      });
      if (error) throw error;
    },
    onSuccess: (_, { requestId }) => {
      queryClient.invalidateQueries({ queryKey: ["mission-tracking", requestId] });
      queryClient.invalidateQueries({ queryKey: ["missionHistory"] });
      queryClient.invalidateQueries({ queryKey: ["requests", "incoming"] });
    },
  });
}
```

- [ ] **Remplacer useCancelRequest dans useServiceRequest.ts**

Dans `src/features/client/hooks/useServiceRequest.ts`, remplacer la fonction `useCancelRequest` (à partir de la ligne `export function useCancelRequest`) :

```typescript
export function useCancelRequest() {
  return useMutation({
    mutationFn: async (requestId: string) => {
      if (!hasSupabaseConfig || !supabase) return;
      const { error } = await supabase.rpc("transition_mission_status", {
        p_request_id: requestId,
        p_new_status: "cancelled",
      });
      if (error) throw error;
    },
    onSuccess: (_, requestId) => {
      queryClient.invalidateQueries({ queryKey: ["mission-tracking", requestId] });
      queryClient.invalidateQueries({ queryKey: ["missionHistory"] });
      queryClient.invalidateQueries({ queryKey: ["workerMissionHistory"] });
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
rtk git add src/features/client/hooks/useUpdateMissionStatus.ts src/features/client/hooks/useServiceRequest.ts
rtk git commit -m "feat(hooks): route status transitions through transition_mission_status RPC"
```

---

## Sprint 2 — Important

### Task 3 : Migration — timeouts pg_cron

**Files:**
- Créer : `supabase/migrations/202605310006_mission_timeouts_cron.sql`

- [ ] **Créer la migration**

```sql
-- supabase/migrations/202605310006_mission_timeouts_cron.sql
-- Deux jobs pg_cron :
-- 1. Expire les assignments 'proposed' sans réponse après 30 min.
-- 2. Auto-close les missions 'worker_done' après 48h si le client ne valide pas.

-- ── 1. Expiration des assignments ────────────────────────────────────────────
create or replace function public.expire_stale_assignments()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cancelled_request_ids uuid[];
begin
  -- Marquer expired les assignments proposés depuis > 30 min
  update public.request_assignments
  set status = 'expired'
  where status = 'proposed'
    and proposed_at < now() - interval '30 minutes';

  -- Trouver les demandes dont TOUS les assignments sont terminés (expired/declined/cancelled)
  -- et dont la demande est encore active (searching/proposed)
  select array_agg(distinct ra.request_id)
  into v_cancelled_request_ids
  from public.request_assignments ra
  join public.service_requests sr on sr.id = ra.request_id
  where sr.status in ('searching', 'proposed')
    and not exists (
      select 1 from public.request_assignments ra2
      where ra2.request_id = ra.request_id
        and ra2.status in ('proposed', 'available', 'accepted')
    );

  if v_cancelled_request_ids is null then return; end if;

  -- Annuler ces demandes et notifier les clients
  update public.service_requests
  set status    = 'cancelled',
      closed_at = now()
  where id = any(v_cancelled_request_ids)
    and status in ('searching', 'proposed');

  insert into public.notifications (user_id, type, title, body, data)
  select
    sr.client_id,
    'mission',
    'Aucun prestataire disponible',
    'Tous les prestataires ont expiré ou refusé votre demande. Vous pouvez relancer la recherche.',
    jsonb_build_object('request_id', sr.id, 'kind', 'all_expired')
  from public.service_requests sr
  where sr.id = any(v_cancelled_request_ids);
end;
$$;

-- ── 2. Auto-close des missions worker_done ────────────────────────────────────
create or replace function public.autoclose_pending_validations()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ids uuid[];
begin
  -- Collecter les missions worker_done depuis > 48h
  select array_agg(id) into v_ids
  from public.service_requests
  where status = 'worker_done'
    and worker_validated_at < now() - interval '48 hours';

  if v_ids is null then return; end if;

  -- Clôturer directement (worker_done → closed)
  -- Le trigger handle_mission_earning gère l'earning pour ce chemin.
  update public.service_requests
  set status    = 'closed',
      closed_at = now()
  where id = any(v_ids);

  -- Notifier les workers que leur paiement est libéré
  insert into public.notifications (user_id, type, title, body, data)
  select
    sr.assigned_worker_id,
    'mission',
    'Paiement libéré',
    'La mission a été clôturée automatiquement. Votre gain est disponible.',
    jsonb_build_object('request_id', sr.id, 'kind', 'auto_closed')
  from public.service_requests sr
  where sr.id = any(v_ids)
    and sr.assigned_worker_id is not null;
end;
$$;

-- ── 3. Planifier avec pg_cron ─────────────────────────────────────────────────
-- Nécessite que l'extension pg_cron soit activée sur le projet Supabase.
-- (Dashboard → Database → Extensions → pg_cron)
select cron.schedule(
  'expire-stale-assignments',
  '*/5 * * * *',
  'select public.expire_stale_assignments()'
);

select cron.schedule(
  'autoclose-pending-validations',
  '*/30 * * * *',
  'select public.autoclose_pending_validations()'
);
```

- [ ] **Activer pg_cron dans le dashboard Supabase**

Avant d'appliquer cette migration :
1. Dashboard Supabase → Database → Extensions
2. Chercher `pg_cron` → activer
3. Attendre la confirmation

- [ ] **Appliquer la migration via MCP**

Utiliser `mcp__plugin_supabase_supabase__apply_migration` :
- `project_id`: `pphizrxhrebhtnntdgtj`
- `name`: `mission_timeouts_cron`
- `query`: le SQL ci-dessus

- [ ] **Commit**

```bash
rtk git add supabase/migrations/202605310006_mission_timeouts_cron.sql
rtk git commit -m "feat(db): pg_cron timeouts — expire stale assignments, auto-close worker_done after 48h"
```

---

### Task 4 : UI — Annuler après acceptation + Abandonner + Litige

**Files:**
- Modifier : `src/features/client/MissionTrackingScreen.tsx`

Cette tâche ajoute trois nouvelles actions dans le layout `showMap` et améliore le layout `fallback` pour l'état `disputed`.

- [ ] **Ajouter les imports nécessaires en haut du fichier**

Dans `src/features/client/MissionTrackingScreen.tsx`, vérifier que `Alert` est bien importé depuis `react-native` (il l'est déjà). Aucun import supplémentaire requis.

- [ ] **Ajouter les boutons dans le bottom sheet du layout showMap**

Dans le layout `showMap`, après le bloc `<RatingModal>` et juste avant `</View></View>` de fermeture du sheet (après la ligne `</View>` qui ferme `tS.sheet`), ajouter les boutons d'action secondaires.

Trouver le bloc :
```typescript
          <RatingModal
            visible={ratingVisible}
```

Juste AVANT ce `<RatingModal>`, et après le bloc `{source !== "worker" && canValidate && <AppButton "Valider">}`, ajouter :

```typescript
          {/* Annuler après acceptation — client uniquement, statuts actifs */}
          {source !== "worker" && requestId && !canValidate && (
            <Pressable
              style={({ pressed }) => [tS.dangerLink, pressed && { opacity: 0.7 }]}
              onPress={() =>
                Alert.alert(
                  "Annuler la mission ?",
                  "Le prestataire sera notifié. Cette action est irréversible.",
                  [
                    { text: "Non, continuer", style: "cancel" },
                    {
                      text: "Oui, annuler",
                      style: "destructive",
                      onPress: () =>
                        cancelRequest.mutate(requestId, {
                          onSuccess: () => navigation.navigate("ClientMissions" as never),
                        }),
                    },
                  ]
                )
              }
            >
              <Text style={[tS.dangerLinkText, { color: colors.danger }]}>{"Annuler la mission"}</Text>
            </Pressable>
          )}

          {/* Abandonner — worker uniquement, statuts actifs hors worker_done */}
          {source === "worker" && requestId && status !== "worker_done" && (
            <Pressable
              style={({ pressed }) => [tS.dangerLink, pressed && { opacity: 0.7 }]}
              onPress={() =>
                Alert.alert(
                  "Abandonner la mission ?",
                  "Le client sera notifié. Votre gain pour cette mission sera annulé.",
                  [
                    { text: "Non, continuer", style: "cancel" },
                    {
                      text: "Oui, abandonner",
                      style: "destructive",
                      onPress: () =>
                        cancelRequest.mutate(requestId, {
                          onSuccess: () => navigation.navigate("AppTabs" as never),
                        }),
                    },
                  ]
                )
              }
            >
              <Text style={[tS.dangerLinkText, { color: colors.danger }]}>{"Abandonner la mission"}</Text>
            </Pressable>
          )}

          {/* Signaler un problème — disponible pour les deux parties, sauf si déjà disputed */}
          {requestId && status !== "disputed" && (
            <Pressable
              style={({ pressed }) => [tS.dangerLink, pressed && { opacity: 0.7 }]}
              onPress={() =>
                Alert.alert(
                  "Signaler un problème ?",
                  "La mission passera en litige. Le support WalyConnect va intervenir.",
                  [
                    { text: "Annuler", style: "cancel" },
                    {
                      text: "Signaler",
                      style: "destructive",
                      onPress: () =>
                        updateStatus.mutate(
                          { requestId, status: "disputed" },
                          { onSuccess: () => navigation.navigate("ClientMissions" as never) },
                        ),
                    },
                  ]
                )
              }
            >
              <Text style={[tS.dangerLinkText, { color: colors.textSecondary }]}>{"Signaler un problème"}</Text>
            </Pressable>
          )}
```

- [ ] **Ajouter les styles manquants dans tS (tracking styles)**

Dans le bloc `const tS = StyleSheet.create({` (vers la fin du fichier), ajouter avant le `});` final :

```typescript
  dangerLink: {
    alignItems: "center",
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  dangerLinkText: {
    ...typography.caption,
    textDecorationLine: "underline",
  },
```

- [ ] **Améliorer le fallback layout pour l'état disputed**

Dans le layout fallback (le `return (...)` après les deux early returns), juste après `<ScreenHeader ...>`, ajouter une bannière d'avertissement conditionnelle :

Trouver `<ScreenHeader` dans le fallback et ajouter juste après :

```typescript
      {status === "disputed" && (
        <View style={[styles.disputeBanner, { backgroundColor: colors.dangerSubtle, borderColor: colors.danger }]}>
          <Ionicons name="warning-outline" size={18} color={colors.danger} />
          <View style={styles.disputeCopy}>
            <Text style={[styles.disputeTitle, { color: colors.danger }]}>{"Mission en litige"}</Text>
            <Text style={[styles.disputeSub, { color: colors.textSecondary }]}>
              {"Le support WalyConnect va vous contacter. Conservez les preuves (photos, messages)."}
            </Text>
          </View>
        </View>
      )}
```

Ajouter dans `const styles = StyleSheet.create({` :

```typescript
  disputeBanner: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: spacing.lg,
    marginHorizontal: spacing.lg,
  },
  disputeCopy: { flex: 1 },
  disputeTitle: { ...typography.bodyMedium, marginBottom: 2 },
  disputeSub: { ...typography.caption },
```

Note : `colors.dangerSubtle` — vérifier dans `src/shared/theme/colors.ts`. S'il n'existe pas, utiliser `colors.surface` à la place et garder `borderColor: colors.danger`.

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/features/client/MissionTrackingScreen.tsx
rtk git commit -m "feat(ui): cancel/abandon/dispute actions on active missions"
```

---

## Sprint 3 — Moyen

### Task 5 : Migration — conservation des messages + void ratings en litige

**Files:**
- Créer : `supabase/migrations/202605310007_mission_cleanup_fixes.sql`

- [ ] **Créer la migration**

```sql
-- supabase/migrations/202605310007_mission_cleanup_fixes.sql
-- 1. Changer le FK de mission_messages de CASCADE à SET NULL pour conserver
--    l'historique des conversations quand une demande est annulée.
-- 2. Trigger pour annuler les notes d'un worker quand une mission passe en litige.

-- ── 1. Conservation des messages ─────────────────────────────────────────────
-- Supprimer l'ancienne contrainte cascade
alter table public.mission_messages
  drop constraint if exists mission_messages_request_id_fkey;

-- Ré-ajouter avec SET NULL (messages conservés, request_id mis à null)
alter table public.mission_messages
  add constraint mission_messages_request_id_fkey
  foreign key (request_id)
  references public.service_requests(id)
  on delete set null;

-- ── 2. Annuler les notes en cas de litige ─────────────────────────────────────
create or replace function public.void_ratings_on_dispute()
returns trigger as $$
begin
  if new.status = 'disputed' and old.status <> 'disputed'
     and new.assigned_worker_id is not null
  then
    -- Supprimer les notes liées à cette mission
    delete from public.mission_ratings
    where request_id = new.id;

    -- Recalculer les stats du worker
    update public.worker_profiles
    set
      rating         = coalesce(
        (select round(avg(mr.rating)::numeric, 2)
           from public.mission_ratings mr
          where mr.ratee_id = new.assigned_worker_id),
        0
      ),
      completed_jobs = (
        select count(*)
          from public.mission_ratings mr
         where mr.ratee_id = new.assigned_worker_id
      )
    where user_id = new.assigned_worker_id;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists on_mission_disputed on public.service_requests;
create trigger on_mission_disputed
  after update on public.service_requests
  for each row execute function public.void_ratings_on_dispute();
```

- [ ] **Appliquer la migration via MCP**

Utiliser `mcp__plugin_supabase_supabase__apply_migration` :
- `project_id`: `pphizrxhrebhtnntdgtj`
- `name`: `mission_cleanup_fixes`
- `query`: le SQL ci-dessus

- [ ] **Commit**

```bash
rtk git add supabase/migrations/202605310007_mission_cleanup_fixes.sql
rtk git commit -m "fix(db): preserve messages on cancel (SET NULL), void ratings on dispute"
```

---

### Task 6 : UI — "Relancer la recherche" + hook

**Files:**
- Créer : `src/features/client/hooks/useRetryServiceRequest.ts`
- Modifier : `src/features/client/ClientMissionsScreen.tsx`

- [ ] **Créer le hook useRetryServiceRequest**

```typescript
// src/features/client/hooks/useRetryServiceRequest.ts
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

export function useRetryServiceRequest() {
  return useMutation({
    mutationFn: async (originalRequestId: string) => {
      if (!hasSupabaseConfig || !supabase) throw new Error("Non disponible en mode démo");

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Non authentifié");

      // Lire les paramètres de la demande originale
      const { data: original, error: fetchError } = await supabase
        .from("service_requests")
        .select("category_id, title, description, address, city, location, urgency, estimated_price")
        .eq("id", originalRequestId)
        .single();
      if (fetchError || !original) throw fetchError ?? new Error("Demande introuvable");

      // Créer une nouvelle demande avec les mêmes paramètres
      const { data, error: createError } = await supabase
        .from("service_requests")
        .insert({
          client_id:       user.id,
          category_id:     original.category_id,
          title:           original.title,
          description:     original.description,
          address:         original.address,
          city:            original.city,
          location:        original.location,
          urgency:         original.urgency,
          estimated_price: original.estimated_price,
          status:          "searching",
        })
        .select("id")
        .single();
      if (createError) throw createError;
      return data.id as string;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["missionHistory"] });
    },
  });
}
```

- [ ] **Intégrer dans ClientMissionsScreen**

Dans `src/features/client/ClientMissionsScreen.tsx`, ajouter l'import et l'usage du hook.

Ajouter l'import en haut du fichier :

```typescript
import { useRetryServiceRequest } from "@/features/client/hooks/useRetryServiceRequest";
```

Dans le corps de `ClientMissionsScreen`, après les hooks existants (`useMissionHistory`, etc.) :

```typescript
const retryRequest = useRetryServiceRequest();
```

Calculer la dernière mission annulée (hors missions actives) :

```typescript
const cancelledMission = missions.find((m) => m.status === "cancelled");
```

Dans le JSX, juste avant la section `{/* Historique */}` (chercher `{recent.length > 0 && (`), ajouter :

```typescript
        {/* Relancer la recherche si dernière demande annulée */}
        {!activeMission && cancelledMission && (
          <View style={[styles.retryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="refresh-circle-outline" size={20} color={colors.primary} />
            <View style={styles.retryCopy}>
              <Text style={[styles.retryTitle, { color: colors.text }]} numberOfLines={1}>
                {cancelledMission.title}
              </Text>
              <Text style={[styles.retrySub, { color: colors.textSecondary }]}>
                {"Demande annulée · Relancer la recherche ?"}
              </Text>
            </View>
            <AppButton
              label="Relancer"
              size="small"
              loading={retryRequest.isPending}
              onPress={() =>
                retryRequest.mutate(cancelledMission.id, {
                  onSuccess: (newRequestId) =>
                    navigation.navigate("MissionTracking", {
                      source: "client",
                      requestId: newRequestId,
                    }),
                  onError: (e) =>
                    Alert.alert("Erreur", e instanceof Error ? e.message : "Impossible de relancer"),
                })
              }
            />
          </View>
        )}
```

- [ ] **Ajouter les imports Alert dans ClientMissionsScreen**

Vérifier que `Alert` est importé depuis `react-native` dans `ClientMissionsScreen.tsx`. L'ajouter si absent :

```typescript
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
```

- [ ] **Ajouter les styles dans ClientMissionsScreen**

Dans `const styles = StyleSheet.create({`, ajouter avant `});` :

```typescript
  retryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.xl,
  },
  retryCopy: { flex: 1 },
  retryTitle: { ...typography.bodyMedium },
  retrySub: { ...typography.caption, marginTop: 2 },
```

- [ ] **Vérifier le typecheck**

```bash
rtk npm run typecheck
```

Résultat attendu : 0 erreurs.

- [ ] **Commit**

```bash
rtk git add src/features/client/hooks/useRetryServiceRequest.ts src/features/client/ClientMissionsScreen.tsx
rtk git commit -m "feat(ui): retry cancelled search with same parameters from ClientMissionsScreen"
```

---

## Vérification finale

- [ ] **Typecheck global**

```bash
rtk npm run check
```

Résultat attendu : 0 erreurs TypeScript.

- [ ] **Test manuel Sprint 1 — state machine**
  1. Créer une demande → accepter (worker) → client tente `cancel` depuis une session SQL directe → RPC doit rejeter si la transition n'est pas autorisée
  2. Tester: worker avance statut (en_route → arrived → in_progress → worker_done) depuis MissionTrackingScreen → vérifier en DB que le statut change correctement
  3. Tester: client valide (`client_confirmed`) → vérifier earning `pending` créé dans `wallet_transactions`
  4. Tester: rating soumis → vérifier `closed` + earning `completed`

- [ ] **Test manuel Sprint 2 — timeouts**
  1. Via SQL Editor: créer un assignment `proposed` avec `proposed_at = now() - interval '35 minutes'` → appeler `select public.expire_stale_assignments()` → vérifier assignment `expired` et si dernier, request `cancelled`
  2. Via SQL Editor: créer une demande `worker_done` avec `worker_validated_at = now() - interval '49 hours'` → appeler `select public.autoclose_pending_validations()` → vérifier `closed` + earning `completed`

- [ ] **Test manuel Sprint 2 — UI**
  1. Client en mission active (showMap) → "Annuler la mission" → alerte de confirmation → confirmer → notification push worker reçue → mission `cancelled`
  2. Worker en mission active (showMap) → "Abandonner la mission" → confirmer → client notifié → mission `cancelled`
  3. "Signaler un problème" → confirmer → statut `disputed` → bannière orange visible sur ClientMissionsScreen

- [ ] **Test manuel Sprint 3**
  1. Annuler une mission qui a des messages → vérifier en DB que `mission_messages` existent toujours avec `request_id = null`
  2. Mission disputée avec une note préexistante → vérifier que la note est supprimée et le rating recalculé
  3. Mission annulée sur ClientMissionsScreen → carte "Relancer" apparaît → tapper → nouvelle demande créée → MissionTracking en état `searching`
