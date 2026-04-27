# WalyConnect Mobile

Application mobile WalyConnect pour connecter rapidement des clients avec des travailleurs, bricoleurs et artisans disponibles à proximité.

## Objectif produit

WalyConnect Mobile remplace la logique job board par un modèle de service à la demande :

- Un client décrit son besoin, choisit une catégorie et réserve un travailleur proche.
- Un travailleur crée son profil, active sa disponibilité et reçoit des demandes pertinentes.
- La mission se termine quand les deux parties valident le travail accompli.

## Stack prévue

- Expo + React Native + TypeScript
- React Navigation
- Supabase Auth, PostgreSQL, Storage et Realtime
- TanStack Query
- Expo SecureStore
- Expo Image Picker

La géolocalisation réelle sera ajoutée avec `npx expo install expo-location` quand le matching de proximité sera branché côté Supabase/PostGIS.

## Structure

```txt
src/
  core/          Providers, auth, client Supabase
  data/          Données mock du MVP
  features/      Parcours onboarding, client, travailleur, profil
  navigation/    Stack et tabs mobile
  shared/        Composants et thème WalyConnect
assets/
  logos/         Logos WalyConnect
  icons/         Icônes d'application et pictogrammes propriétaires
supabase/
  migrations/    Schéma mobile service marketplace
docs/
  product-approach.md
```

## Démarrage

```bash
npm install
npm run start
```

Créer un fichier `.env` depuis `.env.example` :

```bash
cp .env.example .env
```

Variables attendues :

```bash
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

## Parcours MVP

1. Authentification client/travailleur.
2. Création du profil travailleur.
3. Recherche d'un travailleur proche par catégorie.
4. Réservation d'une intervention.
5. Suivi de mission avec statuts.
6. Validation client et travailleur.
7. Note et historique.

## Base de données

Le schéma mobile est dans :

```txt
supabase/migrations/202604270001_mobile_service_marketplace.sql
```

Il est pensé pour un nouveau projet Supabase ou une migration volontaire de l'ancien modèle job board. Ne pas l'appliquer tel quel sur la base web existante sans plan de migration, car l'ancien projet utilise déjà des rôles `candidat/recruteur`.
