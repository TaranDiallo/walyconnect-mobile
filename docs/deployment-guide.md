# Guide de déploiement WalyConnect Mobile
> App Store (iOS) + Google Play (Android)

**Date :** 2026-05-08  
**Stack :** Expo SDK 55 · React Native 0.83 · Supabase · EAS Build  
**Statut global :** ~70% prêt — fonctionnalités core complètes, infrastructure à finaliser

---

## 1. État des lieux

### Ce qui est implémenté et fonctionnel

| Domaine | Statut | Détail |
|---------|--------|--------|
| **Authentification OTP SMS** | ✅ Complet | Phone → Nimba SMS → OTP → session JWT |
| **Onboarding** | ✅ Complet | Sélection de rôle, profil client, profil travailleur |
| **Navigation 3 étapes** | ✅ Complet | Auth → Onboarding → App (tabs rôle-aware) |
| **Écrans client** | ✅ Complet | Home, Missions, Détail, Suivi, Historique |
| **Écrans travailleur** | ✅ Complet | Home, Wallet, Profil, Requête détail, Profil public |
| **Chat in-app** | ✅ Complet | Realtime via Supabase Postgres Changes |
| **Notifications in-app** | ✅ Complet | Realtime, mark-read, swipe-delete |
| **Géolocalisation** | ✅ Complet | GPS toutes les 30 s, PostGIS côté serveur |
| **Upload avatar/document** | ✅ Complet | Supabase Storage, buckets sécurisés |
| **Wallet/transactions** | ✅ Complet | Historique GNF, types earning/withdrawal |
| **Edge Functions** | ✅ Complet | sms-hook, delete-account, send-push-notification |
| **Base de données** | ✅ Complet | 12 migrations, RLS, triggers, RPCs PostGIS |
| **Push notifications (device)** | ❌ Manquant | Token Expo non enregistré — livraison impossible |
| **Deep linking** | ❌ Manquant | Scheme déclaré, handlers non implémentés |
| **CI/CD** | ❌ Manquant | Aucun pipeline automatisé |
| **Tests** | ❌ Manquant | Aucun framework configuré |

### Ce qui reste à faire avant soumission

**Bloquant (doit être fait) :**
1. Enregistrement du push token Expo dans la DB → livraison des notifs
2. Configurer les credentials de soumission dans `eas.json`
3. Créer les comptes App Store Connect et Google Play Console

**Important (fortement recommandé) :**
4. Pipeline CI/CD GitHub Actions
5. Deep linking handlers
6. Désactiver `demoRole` dans les builds production

---

## 2. Variables d'environnement

### 2.1 App mobile — fichier `.env`

Ces variables sont **embarquées dans le bundle JavaScript** via le préfixe `EXPO_PUBLIC_`. Elles sont visibles par quiconque décompile l'APK/IPA. Ne jamais y placer de secrets serveur.

```bash
# .env (copier depuis .env.example)
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<clé anon publique>
```

| Variable | Source | Sécurité |
|----------|--------|----------|
| `EXPO_PUBLIC_SUPABASE_URL` | Dashboard Supabase → Settings → API → Project URL | Public par design — protégé par RLS |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Dashboard Supabase → Settings → API → `anon public` | Public par design — protégé par RLS |

> La clé `anon` ne permet d'accéder qu'aux données autorisées par les politiques RLS. Toutes les tables sont protégées — ce n'est pas un secret à cacher mais une clé d'accès publique contrôlée.

### 2.2 Supabase Vault — secrets serveur

Ces variables ne quittent **jamais** le serveur. Elles sont injectées dans les Edge Functions via `supabase secrets set`.

```bash
supabase secrets set \
  SEND_SMS_HOOK_SECRET="v1,whsec_<valeur copiée du dashboard Auth → Hooks>" \
  NIMBA_SERVICE_ID="<depuis dashboard Nimba>" \
  NIMBA_SECRET_TOKEN="<depuis dashboard Nimba>" \
  NIMBA_SENDER_NAME="WalyConn"
```

| Variable | Utilisée par | Source |
|----------|-------------|--------|
| `SEND_SMS_HOOK_SECRET` | `sms-hook` | Dashboard Supabase → Auth → Hooks → Signing Secret |
| `NIMBA_SERVICE_ID` | `sms-hook` | Dashboard Nimba SMS |
| `NIMBA_SECRET_TOKEN` | `sms-hook` | Dashboard Nimba SMS |
| `NIMBA_SENDER_NAME` | `sms-hook` | Librement défini, max 11 chars |

### 2.3 EAS Build — secrets CI/CD

Ces variables sont stockées dans le dashboard EAS ou dans les secrets GitHub.

| Variable | Usage | Où configurer |
|----------|-------|---------------|
| `EXPO_TOKEN` | Authentification EAS en CI | `eas.expo.dev` → Account → Access Tokens |
| `EXPO_PUBLIC_SUPABASE_URL` | Injecté au build time | EAS Dashboard → Project → Secrets ou GitHub Secrets |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Injecté au build time | EAS Dashboard → Project → Secrets ou GitHub Secrets |

---

## 3. Infrastructure requise

### 3.1 Supabase

**Projet actuel :** `pphizrxhrebhtnntdgtj` (Supabase Cloud)

| Service | Configuration requise | Statut |
|---------|----------------------|--------|
| PostgreSQL + PostGIS | Automatique avec Supabase | ✅ |
| Auth Phone (OTP) | Activer le provider Phone | À vérifier |
| SMS Hook → sms-hook | Activer dans Auth → Hooks | À vérifier |
| Storage buckets | `avatars`, `documents` | À vérifier |
| Edge Functions déployées | sms-hook, delete-account, send-push | À vérifier |
| RLS activé sur toutes les tables | Via migrations | ✅ |

**Déploiement migrations + fonctions :**
```bash
# Lier au projet Supabase
supabase link --project-ref pphizrxhrebhtnntdgtj

# Pousser toutes les migrations
supabase db push

# Déployer les 3 Edge Functions
supabase functions deploy sms-hook
supabase functions deploy delete-account
supabase functions deploy send-push-notification

# Vérifier
supabase functions list
supabase migrations list
```

### 3.2 Compte EAS (Expo Application Services)

EAS Build compile l'app dans le cloud sans XCode/Android Studio local.

```bash
# Installer EAS CLI
npm install -g eas-cli

# Connexion
eas login

# Vérifier la configuration
eas project:info
```

- **EAS Project ID :** `08399447-7be2-44c4-b842-221ec69ea11e` (déjà configuré dans `app.json`)
- **URL :** `expo.dev/accounts/<username>/projects/walyconnect-mobile`

### 3.3 Comptes stores

| Plateforme | Compte requis | Coût | Délai approbation |
|-----------|--------------|------|-------------------|
| **App Store** | Apple Developer Program | 99 USD/an | 24-48h |
| **Google Play** | Google Play Console | 25 USD (one-time) | Quelques heures |

---

## 4. Pipeline de déploiement

### 4.1 Flux général

```
Code → GitHub → CI (check + build) → EAS Build → Stores → Utilisateurs
                     │
                     ├── main branch → TestFlight + Play Internal Track
                     └── tag v*.*.* → App Store + Play Store production
```

### 4.2 Workflow GitHub Actions recommandé

Créer `.github/workflows/deploy.yml` :

```yaml
name: CI/CD

on:
  push:
    branches: [main]
    tags: ['v*.*.*']
  pull_request:
    branches: [main]

env:
  EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}

jobs:
  # ───────────────────── CHECK ─────────────────────
  check:
    name: TypeScript + Lint
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run check   # typecheck + lint

  # ───────────────────── BUILD iOS ─────────────────
  build-ios:
    name: Build iOS
    needs: check
    runs-on: ubuntu-latest
    if: github.event_name == 'push'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - uses: expo/expo-github-action@v8
        with:
          expo-version: latest
          token: ${{ secrets.EXPO_TOKEN }}
      - name: Build iOS
        run: |
          if [[ $GITHUB_REF == refs/tags/* ]]; then
            eas build --platform ios --profile production --non-interactive
          else
            eas build --platform ios --profile preview --non-interactive
          fi

  # ───────────────────── BUILD Android ─────────────
  build-android:
    name: Build Android
    needs: check
    runs-on: ubuntu-latest
    if: github.event_name == 'push'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - uses: expo/expo-github-action@v8
        with:
          expo-version: latest
          token: ${{ secrets.EXPO_TOKEN }}
      - name: Build Android
        run: |
          if [[ $GITHUB_REF == refs/tags/* ]]; then
            eas build --platform android --profile production --non-interactive
          else
            eas build --platform android --profile preview --non-interactive
          fi

  # ───────────────────── SUBMIT ─────────────────────
  submit:
    name: Submit to stores
    needs: [build-ios, build-android]
    runs-on: ubuntu-latest
    if: startsWith(github.ref, 'refs/tags/v')
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - uses: expo/expo-github-action@v8
        with:
          expo-version: latest
          token: ${{ secrets.EXPO_TOKEN }}
      - name: Submit iOS → TestFlight
        run: eas submit --platform ios --non-interactive
      - name: Submit Android → Play Store
        run: eas submit --platform android --non-interactive
```

**Secrets GitHub à configurer** (`Settings → Secrets → Actions`) :
```
EXPO_TOKEN                    # Jeton EAS (expo.dev → Account → Access Tokens)
EXPO_PUBLIC_SUPABASE_URL      # URL Supabase (injecté au build time)
EXPO_PUBLIC_SUPABASE_ANON_KEY # Clé anon Supabase
```

### 4.3 Configuration `eas.json` complète

Remplacer le `eas.json` actuel par :

```json
{
  "cli": {
    "version": ">= 18.11.0",
    "appVersionSource": "remote"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "env": {
        "EXPO_PUBLIC_SUPABASE_URL": "https://pphizrxhrebhtnntdgtj.supabase.co",
        "EXPO_PUBLIC_SUPABASE_ANON_KEY": "<dev anon key>"
      }
    },
    "preview": {
      "distribution": "internal",
      "ios": { "simulator": false },
      "env": {
        "EXPO_PUBLIC_SUPABASE_URL": "https://pphizrxhrebhtnntdgtj.supabase.co",
        "EXPO_PUBLIC_SUPABASE_ANON_KEY": "<staging anon key>"
      }
    },
    "production": {
      "autoIncrement": true,
      "env": {
        "EXPO_PUBLIC_SUPABASE_URL": "https://pphizrxhrebhtnntdgtj.supabase.co",
        "EXPO_PUBLIC_SUPABASE_ANON_KEY": "<production anon key>"
      }
    }
  },
  "submit": {
    "production": {
      "ios": {
        "appleId": "<apple-id>@example.com",
        "ascAppId": "<App Store Connect App ID>",
        "appleTeamId": "<TEAM_ID>"
      },
      "android": {
        "serviceAccountKeyPath": "./google-play-service-account.json",
        "track": "internal"
      }
    }
  }
}
```

### 4.4 Signing des apps

**iOS — via EAS Managed Credentials (recommandé) :**
```bash
# EAS gère automatiquement les certificats et provisioning profiles
eas credentials --platform ios
# Choisir "Managed by EAS"
```

**Android — via EAS Managed Credentials :**
```bash
eas credentials --platform android
# Choisir "Managed by EAS" pour la keystore
```

> Pour la soumission sur le Play Store, EAS a besoin d'un fichier JSON de compte de service Google. Voir la section 5.3.

---

## 5. Soumission aux stores

### 5.1 Apple App Store

**Prérequis :**
- Compte Apple Developer actif (apple.com/developer)
- App créée dans App Store Connect (appstoreconnect.apple.com)
- Certificats gérés par EAS (section 4.4)

**Informations à préparer :**
```
App Name:         WalyConnect
Bundle ID:        com.walyconnect.mobile
Category:         Lifestyle / Utilities
Age Rating:       4+
Countries:        Guinée (et autres si requis)
Support URL:      https://walyconnect.app/support
Privacy URL:      https://walyconnect.app/privacy
Description FR:   ...
Screenshots:      iPhone 6.9" (6 minimum), iPad (si tablet supporté)
```

**Politiques Apple à vérifier :**
- `ITSAppUsesNonExemptEncryption: false` → déjà dans `app.json` ✅
- Utilisation de la localisation → description fournie ✅
- Photos/caméra → descriptions fournies ✅
- Aucun achat in-app → pas de configuration StoreKit requise

**Processus :**
```bash
# Build production
eas build --platform ios --profile production

# Soumission à TestFlight
eas submit --platform ios

# Puis dans App Store Connect :
# 1. Compléter les métadonnées
# 2. Ajouter les screenshots
# 3. Soumettre pour review
```

**Délai de review Apple :** 24-72h en moyenne

### 5.2 Google Play Store

**Prérequis :**
- Compte Google Play Console actif (play.google.com/console)
- App créée dans la console
- Compte de service Google (JSON) avec accès Play Store

**Informations à préparer :**
```
App Name:         WalyConnect
Package:          com.walyconnect.mobile
Category:         Tools / Business
Content Rating:   Everyone
Countries:        Guinée (et autres)
Default Language: fr-FR
Short Description (80 chars): Trouvez des artisans qualifiés près de chez vous
Full Description: ...
Screenshots:      Phone (min 2), 7" tablet, 10" tablet
Feature Graphic:  1024x500 JPG/PNG
Icon:             512x512 PNG
```

**Processus :**
```bash
# Build production (AAB requis pour Play Store)
eas build --platform android --profile production

# Soumission
eas submit --platform android
```

**Délai de review Google :** quelques heures à 3 jours

### 5.3 Service Account Google Play (pour EAS Submit)

1. Aller sur [console.cloud.google.com](https://console.cloud.google.com)
2. Créer un projet ou utiliser l'existant
3. Activer l'API "Google Play Android Developer"
4. IAM → Créer compte de service → Rôle "Service Account User"
5. Télécharger la clé JSON → stocker comme `google-play-service-account.json`
6. Dans Play Console → Setup → API Access → Lier ce compte de service
7. Donner les permissions "Release Manager" au compte de service

```bash
# Ne jamais committer ce fichier
echo "google-play-service-account.json" >> .gitignore

# Pour CI/CD : stocker le contenu JSON dans un secret GitHub
# GOOGLE_PLAY_SERVICE_ACCOUNT_JSON = <contenu JSON encodé base64>
```

---

## 6. Sécurité

### 6.1 Analyse des risques

| Risque | Niveau | Statut | Action |
|--------|--------|--------|--------|
| `.env` dans git | Critique | ✅ Pas dans git (`.gitignore` correct) | Rien à faire |
| Anon key exposée dans le bundle | Élevé | ✅ Par design — protégé par RLS | Auditer les policies RLS |
| Secrets Nimba côté serveur | Élevé | À vérifier | Confirmer via `supabase secrets list` |
| Push token non enregistré | Moyen | ❌ Non implémenté | Voir section 6.4 |
| Demo mode en production | Moyen | ❌ À désactiver | Voir section 6.5 |
| RECORD_AUDIO non utilisé | Faible | ⚠️ Déclaré inutilement | Retirer de `app.json` |
| Historique localisation jamais purgé | Moyen | À implémenter | Politique de rétention |

### 6.2 Vérification des secrets Supabase

```bash
# Vérifier que les secrets sont bien en place (liste sans valeurs)
supabase secrets list

# Sortie attendue :
# SEND_SMS_HOOK_SECRET
# NIMBA_SERVICE_ID
# NIMBA_SECRET_TOKEN
# NIMBA_SENDER_NAME
```

### 6.3 Audit RLS

Chaque table doit avoir des politiques RLS strictes. Vérifier dans le dashboard Supabase (Table Editor → RLS Policies) ou via SQL :

```sql
-- Lister toutes les tables et leur statut RLS
SELECT
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Lister toutes les politiques
SELECT schemaname, tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
```

**Tables critiques à auditer :**
- `profiles` — accès lecture/écriture limité au propriétaire
- `worker_profiles` — lecture publique (données display), écriture propriétaire
- `service_requests` — accès limité aux parties de la mission
- `request_assignments` — accès limité au worker et client concernés
- `mission_messages` — accès limité aux participants
- `wallet_transactions` — lecture propriétaire uniquement
- `notifications` — accès propriétaire uniquement

### 6.4 Push notifications — implémenter le token

**Fichier à modifier :** [src/features/notifications/hooks/useNotifications.ts](../src/features/notifications/hooks/useNotifications.ts)

Ajouter l'enregistrement du token Expo dans `AuthProvider` ou dans un hook dédié :

```typescript
// src/features/notifications/hooks/useRegisterPushToken.ts
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

export async function registerPushToken(userId: string) {
  if (!Device.isDevice) return; // Ignore les simulateurs

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return;

  // Android : canal obligatoire
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
    });
  }

  const token = (await Notifications.getExpoPushTokenAsync({
    projectId: '08399447-7be2-44c4-b842-221ec69ea11e',
  })).data;

  // Stocker dans Supabase
  await supabase
    .from('profiles')
    .update({ push_token: token })
    .eq('user_id', userId);
}
```

**Migration DB requise :**
```sql
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS push_token TEXT;
```

### 6.5 Désactiver le mode démo en production

**Option recommandée — variable d'environnement build-time :**

Dans `app.json` ajouter :
```json
"extra": {
  "enableDemoMode": false
}
```

Dans `eas.json` profiles :
```json
"development": {
  "env": { "EXPO_PUBLIC_DEMO_MODE": "true" }
},
"production": {
  "env": { "EXPO_PUBLIC_DEMO_MODE": "false" }
}
```

Dans `AuthProvider.tsx`, conditionner :
```typescript
const DEMO_ENABLED = process.env.EXPO_PUBLIC_DEMO_MODE === 'true';
// Ne proposer demoRole que si DEMO_ENABLED
```

### 6.6 Retirer RECORD_AUDIO

Dans `app.json`, supprimer `"android.permission.RECORD_AUDIO"` de `android.permissions` si le chat audio n'est pas implémenté — Apple et Google questionnent toute permission non justifiée.

---

## 7. Checklist complète de déploiement

### Semaine -2 (Préparation infrastructure)

**Supabase**
- [ ] Confirmer que toutes les migrations sont appliquées (`supabase migrations list`)
- [ ] Vérifier RLS sur toutes les tables
- [ ] Déployer les 3 Edge Functions
- [ ] Configurer les secrets Supabase vault (`supabase secrets set ...`)
- [ ] Configurer le hook SMS dans Auth → Hooks → Send SMS
- [ ] Tester un envoi OTP réel sur numéro guinéen
- [ ] Créer les buckets Storage `avatars` et `documents` avec policies

**Comptes stores**
- [ ] Créer compte Apple Developer (si pas existant)
- [ ] Créer compte Google Play Console (si pas existant)
- [ ] Créer l'app dans App Store Connect (Bundle ID : `com.walyconnect.mobile`)
- [ ] Créer l'app dans Google Play Console (Package : `com.walyconnect.mobile`)

**EAS**
- [ ] Vérifier connexion EAS (`eas whoami`)
- [ ] Configurer credentials iOS (`eas credentials --platform ios`)
- [ ] Configurer credentials Android (`eas credentials --platform android`)
- [ ] Générer service account JSON Google Play
- [ ] Compléter `eas.json` avec les credentials submit

### Semaine -1 (Build & QA)

**CI/CD**
- [ ] Créer `.github/workflows/deploy.yml`
- [ ] Ajouter secrets dans GitHub : `EXPO_TOKEN`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Tester le pipeline sur une branche de test

**Code**
- [ ] Implémenter l'enregistrement du push token (section 6.4)
- [ ] Ajouter la migration `push_token` column
- [ ] Désactiver demo mode en production (section 6.5)
- [ ] Retirer `RECORD_AUDIO` si non utilisé
- [ ] Lancer `npm run check` → 0 erreurs

**QA sur device physique**
- [ ] Test complet du flux client (créer demande → suivi → confirmer)
- [ ] Test complet du flux travailleur (voir demande → accepter → arriver → terminer)
- [ ] Test OTP sur numéro guinéen réel
- [ ] Test notifications push (si implémenté)
- [ ] Test delete account (GDPR)
- [ ] Test sur iOS et Android physiques

**Assets stores**
- [ ] Screenshots iPhone 6.9" (6 requis) — tous les écrans principaux
- [ ] Screenshots Android phone (8 requis)
- [ ] Feature graphic 1024×500 Android
- [ ] Icône 512×512 Android
- [ ] Rédiger descriptions en français (court + long)
- [ ] Préparer politique de confidentialité (URL publique)
- [ ] Préparer conditions d'utilisation

### Jour J (Build production)

```bash
# 1. Vérifier l'état du code
npm run check

# 2. Bump de version si nécessaire (auto-increment configuré dans eas.json)
# eas.json "autoIncrement": true gère le build number automatiquement
# Bumper manuellement le version string si nécessaire :
# app.json "version": "1.0.0" → "1.0.1"

# 3. Build iOS
eas build --platform ios --profile production

# 4. Build Android
eas build --platform android --profile production

# 5. Soumettre (après validation des builds)
eas submit --platform ios
eas submit --platform android
```

### Post-lancement

- [ ] Monitorer les logs Supabase (Edge Functions, Auth)
- [ ] Monitorer les reviews App Store / Play Store
- [ ] Configurer Sentry ou autre crash reporting (recommandé)
- [ ] Préparer une procédure de rollback (builds précédents disponibles sur EAS)

---

## 8. Commandes de référence rapide

```bash
# Dev local
npm run start                              # Expo dev server
npm run ios                                # Simulateur iOS
npm run android                            # Émulateur Android
npm run check                              # Typecheck + lint

# Supabase
supabase link --project-ref <ref>          # Lier au projet
supabase db push                           # Appliquer migrations
supabase functions deploy <name>           # Déployer une Edge Function
supabase secrets set KEY=val               # Définir un secret serveur
supabase secrets list                      # Lister les secrets (sans valeurs)
supabase migrations list                   # Lister les migrations

# EAS Build
eas build --platform ios --profile development    # Build dev (Expo Dev Client)
eas build --platform ios --profile preview        # Build preview (internal)
eas build --platform ios --profile production     # Build production
eas build --platform android --profile production
eas build:list                                    # Lister les builds récents

# EAS Submit
eas submit --platform ios                  # Soumettre le dernier build iOS
eas submit --platform android              # Soumettre le dernier build Android

# EAS Credentials
eas credentials --platform ios             # Gérer certificats iOS
eas credentials --platform android         # Gérer keystore Android

# OTA Updates (sans rebuild)
eas update --branch production --message "Fix critique"   # Push JS bundle
```

---

## 9. Ressources

| Ressource | URL |
|-----------|-----|
| EAS Build docs | expo.dev/eas |
| App Store Connect | appstoreconnect.apple.com |
| Google Play Console | play.google.com/console |
| Supabase Dashboard | app.supabase.com |
| Nimba SMS Dashboard | nimbasms.com |
| Expo notifications guide | docs.expo.dev/push-notifications |
| EAS Submit iOS | docs.expo.dev/submit/ios |
| EAS Submit Android | docs.expo.dev/submit/android |
| Apple review guidelines | developer.apple.com/app-store/review/guidelines |
| Google Play policies | play.google.com/about/developer-content-policy |
