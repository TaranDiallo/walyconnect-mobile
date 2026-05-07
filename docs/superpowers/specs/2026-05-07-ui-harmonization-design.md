# UI Harmonization — Design Spec

**Date:** 2026-05-07
**Approche:** Composants partagés d'abord, déviations écran par écran ensuite.

---

## Objectif

Uniformiser boutons, champs de saisie, états pressed, icônes de retour et imports de couleurs à travers toute l'app. Aucune nouvelle fonctionnalité, aucun changement de navigation ni de logique métier.

---

## 1. AppButton

| Propriété | Avant | Après |
|---|---|---|
| `minHeight` (default) | 50px | **52px** |
| `minHeight` (small) | 36px | **38px** |
| `borderRadius` (default) | `radii.md` (10px) | `radii.md` (10px) — inchangé |
| `borderRadius` (small) | `radii.sm` (8px) | `radii.sm` (8px) — inchangé |
| `fontWeight` label small | non défini | **`"600"`** |
| Pressed state | `transform: [{ scale: 0.97 }]` | `transform: [{ scale: 0.97 }]` + `opacity: 0.85` |

---

## 2. Input

| Propriété | Avant | Après |
|---|---|---|
| `height` | 52px | 52px — inchangé |
| `borderRadius` | `radii.xl` (14px) | **`radii.md`** (10px) |
| Couleur erreur | `"#d12b20"` hardcodé | `colors.danger` via `useColors()` |

---

## 3. BackButton (nouveau composant partagé)

Fichier : `src/shared/components/BackButton.tsx`

- Icône : `chevron-back` sur iOS, `arrow-back` sur Android (`Platform.OS`)
- Taille icône : 24px
- Couleur : `colors.primary`
- `hitSlop={12}`
- Remplace tous les `Pressable` + texte `"← Retour"` dans les écrans d'onboarding

---

## 4. Pressed states — règle unifiée

| Contexte | Règle |
|---|---|
| Boutons, petits éléments interactifs | `{ opacity: 0.85, transform: [{ scale: 0.97 }] }` |
| Grandes cartes (workerCard, requestCard, missionBanner, locationBox) | `{ opacity: 0.85 }` seul |

Supprimer les variantes `opacity: 0.7` et `opacity: 0.75` existantes.

---

## 5. Corrections par écran

### PhoneEntryScreen
- Garder le container custom (le préfixe `+224` avec séparateur ne rentre pas dans `Input`)
- Aligner ses tokens visuels sur `Input` : `height: 52`, `borderRadius: radii.md` (10px), `borderColor: colors.border`, `backgroundColor: colors.surface`
- Retirer les styles dérivés qui dupliquaient ces valeurs
- Remplacer `Pressable` + `"← Retour"` par `BackButton`
- Migrer import `colors` statique → `useColors()`

### SignupClientScreen
- Remplacer `Pressable` + `"← Retour"` par `BackButton`
- Migrer import `colors` statique → `useColors()`

### SignupWorkerScreen
- Remplacer `Pressable` + `"← Retour"` par `BackButton`
- Migrer import `colors` statique → `useColors()`

### WelcomeScreen
- Migrer import `colors` statique → `useColors()`

### WorkerHomeScreen
- Retirer `minHeight: 44` sur `actionBtn` (laisser AppButton appliquer 52px)

### ClientHomeScreen, ProfileScreen, MissionTrackingScreen, RequestDetailsScreen
- Uniformiser `styles.pressed` selon la règle unifiée de la section 4

---

## 6. Ce qu'on ne touche PAS

- `colors.ts` — palette cohérente, aucun changement
- `typography.ts` — aucun changement
- `spacing.ts` / `radii` — aucun changement aux valeurs, uniquement aux usages
- Logique métier, hooks, navigation
- Composants non listés ci-dessus

---

## Critères de succès

- `AppButton` et `Input` ont la même hauteur (52px) et même rayon (10px)
- Aucun fichier n'importe `colors` statique — tous utilisent `useColors()`
- Aucun texte `"← Retour"` dans les écrans — remplacé par `BackButton`
- Aucune couleur hardcodée dans les composants partagés
- Un seul pattern pressed dans toute l'app
- `npx tsc --noEmit` passe sans erreur
