# Guide de déploiement — Authentification WalyConnect

## Vue d'ensemble

WalyConnect utilise une authentification par **OTP SMS** (code à usage unique envoyé par SMS). Le numéro de téléphone est le seul identifiant — pas de mot de passe, pas d'email obligatoire.

Trois services sont impliqués :

| Service | Rôle |
|---------|------|
| **Supabase Auth** | Génère l'OTP, valide le code, émet la session JWT |
| **Edge Function `sms-hook`** | Reçoit l'ordre d'envoi de Supabase et appelle Nimba |
| **Nimba SMS** | Opérateur SMS local (Guinée) qui achemine le message |

---

## Flux complet étape par étape

```
Utilisateur          App mobile              Supabase Auth         Edge Function          Nimba SMS
     │                    │                        │                      │                   │
     │  Saisit numéro     │                        │                      │                   │
     │ ──────────────────>│                        │                      │                   │
     │                    │  signInWithOtp(phone)  │                      │                   │
     │                    │ ──────────────────────>│                      │                   │
     │                    │                        │  POST /sms-hook      │                   │
     │                    │                        │  (payload signé)     │                   │
     │                    │                        │ ────────────────────>│                   │
     │                    │                        │                      │  POST /messages    │
     │                    │                        │                      │ ──────────────────>│
     │                    │                        │                      │  200 OK            │
     │                    │                        │                      │ <──────────────────│
     │                    │  200 OK                │                      │                   │
     │                    │ <──────────────────────│                      │                   │
     │  Reçoit le SMS     │                        │                      │                   │
     │ <──────────────────│                        │                      │                   │
     │  Saisit le code    │                        │                      │                   │
     │ ──────────────────>│                        │                      │                   │
     │                    │  verifyOtp(phone, code)│                      │                   │
     │                    │ ──────────────────────>│                      │                   │
     │                    │  Session JWT           │                      │                   │
     │                    │ <──────────────────────│                      │                   │
     │  Accès à l'appli   │                        │                      │                   │
     │ <──────────────────│                        │                      │                   │
```

---

## Secrets et variables d'environnement

### 1. App mobile — fichier `.env`

Ces variables sont **embarquées dans le bundle** (préfixe `EXPO_PUBLIC_`). Ne jamais y mettre de secrets serveur.

| Variable | Description | Où la trouver |
|----------|-------------|---------------|
| `EXPO_PUBLIC_SUPABASE_URL` | URL du projet Supabase | Dashboard Supabase → Settings → API → Project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clé anonyme publique | Dashboard Supabase → Settings → API → `anon` `public` |

```bash
# .env (copier depuis .env.example)
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

> La clé `anon` est publique par conception — elle ne donne accès qu'aux données autorisées par les règles RLS.

---

### 2. Edge Function `sms-hook` — secrets Supabase

Ces variables vivent **uniquement côté serveur** dans le vault Supabase. Elles ne sont jamais exposées à l'app.

| Variable | Description | Où la trouver / comment générer |
|----------|-------------|----------------------------------|
| `SEND_SMS_HOOK_SECRET` | Secret de signature du hook Supabase (format `v1,whsec_...`) | Dashboard Supabase → Authentication → Hooks → "Send SMS" → copier la valeur affichée |
| `NIMBA_SERVICE_ID` | Identifiant du service Nimba | Dashboard Nimba SMS → API Keys |
| `NIMBA_SECRET_TOKEN` | Token d'authentification Nimba | Dashboard Nimba SMS → API Keys |
| `NIMBA_SENDER_NAME` | Nom affiché comme expéditeur du SMS | Valeur libre (ex : `NOMADE`, max 11 caractères) |

**Commande de déploiement des secrets :**
```bash
supabase secrets set \
  SEND_SMS_HOOK_SECRET="v1,whsec_<valeur copiée du dashboard>" \
  NIMBA_SERVICE_ID="<votre service id>" \
  NIMBA_SECRET_TOKEN="<votre secret token>" \
  NIMBA_SENDER_NAME="NOMADE"
```

---

## Configuration du Dashboard Supabase

### Étape 1 — Activer l'authentification par téléphone

1. Dashboard → **Authentication** → **Providers**
2. Activer **Phone**
3. Choisir **Custom SMS Provider** (ne pas utiliser Twilio ou Vonage)
4. Sauvegarder

### Étape 2 — Configurer le hook "Send SMS"

1. Dashboard → **Authentication** → **Hooks**
2. Activer le hook **"Send SMS"**
3. Sélectionner **"Supabase Edge Function"**
4. Choisir la fonction `sms-hook`
5. Copier la valeur du champ **"Signing Secret"** → c'est votre `SEND_SMS_HOOK_SECRET`
6. Sauvegarder

> Le hook intercepte chaque demande d'envoi d'OTP de Supabase Auth et la redirige vers votre Edge Function plutôt que vers un opérateur par défaut.

---

## Déploiement de l'Edge Function

```bash
# Depuis la racine du projet
supabase functions deploy sms-hook

# Vérifier que la fonction est bien déployée
supabase functions list
```

La fonction est dans [supabase/functions/sms-hook/index.ts](../supabase/functions/sms-hook/index.ts).

**Ce qu'elle fait :**
1. Reçoit le payload de Supabase Auth (numéro de téléphone + OTP généré)
2. Vérifie la signature HMAC du payload avec `SEND_SMS_HOOK_SECRET` — rejette toute requête non signée (protection contre les appels frauduleux)
3. Appelle l'API Nimba SMS en Basic Auth (`NIMBA_SERVICE_ID:NIMBA_SECRET_TOKEN`)
4. Envoie le SMS : `"Votre code WalyConnect : <OTP>"`
5. Retourne `{}` (200) si succès — Supabase considère alors l'OTP comme envoyé

---

## Flux de navigation post-authentification

Après vérification de l'OTP, `AuthProvider` charge le profil depuis la table `profiles` :

```
Session JWT valide
       │
       ▼
profiles.onboarding_complete = false ?
       │ oui                    │ non
       ▼                        ▼
  Onboarding              profiles.account_type
  (SignupRole →              │ "client"     │ "worker"
   SignupClient ou           ▼              ▼
   SignupWorker)         ClientTabs    WorkerTabs
```

L'onboarding (SignupClient / SignupWorker) écrit dans `profiles` :
- `full_name`, `account_type`, `city`, `email`, `phone`
- `onboarding_complete = true` → débloque l'accès à l'interface principale

---

## Mode démo (sans Supabase)

Si `EXPO_PUBLIC_SUPABASE_URL` ou `EXPO_PUBLIC_SUPABASE_ANON_KEY` sont absents du `.env`, `hasSupabaseConfig` vaut `false` dans [src/core/supabase/client.ts](../src/core/supabase/client.ts).

Dans ce mode :
- Le client Supabase n'est pas instancié
- `useRequestOtp` et `useVerifyOtp` retournent `"Non disponible en mode démo."`
- L'`AuthProvider` ne charge aucune session
- La navigation permet quand même d'explorer l'interface via le sélecteur de rôle (`demoRole`) sur le WelcomeScreen

---

## Checklist de déploiement

- [ ] Créer un projet Supabase (ou utiliser l'existant `pphizrxhrebhtnntdgtj`)
- [ ] Copier `.env.example` → `.env` et remplir `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Activer le provider Phone dans le dashboard Supabase
- [ ] Configurer le hook "Send SMS" → Edge Function `sms-hook`
- [ ] Récupérer le `Signing Secret` du hook
- [ ] Récupérer `NIMBA_SERVICE_ID` et `NIMBA_SECRET_TOKEN` sur le dashboard Nimba
- [ ] Déployer les secrets : `supabase secrets set ...`
- [ ] Déployer l'Edge Function : `supabase functions deploy sms-hook`
- [ ] Tester un envoi OTP avec un numéro guinéen réel
- [ ] Vérifier que la table `profiles` a bien une ligne créée après le signup
