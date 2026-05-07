# UI Harmonization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uniformiser boutons, champs, états pressed, icône de retour et imports de couleurs dans toute l'app sans toucher à la logique métier ni à la navigation.

**Architecture:** Approche composants partagés d'abord — AppButton et Input sont corrigés en une seule fois, ce qui propage automatiquement 52px / radii.md à tous les écrans qui les utilisent. BackButton est créé une seule fois et utilisé dans les trois écrans d'onboarding. Les migrations `useColors()` et les corrections de pressed state sont ensuite appliquées écran par écran.

**Tech Stack:** React Native / Expo, TypeScript, Ionicons (`@expo/vector-icons`), `Platform` API, `useColors()` de `@/shared/theme/ThemeContext`.

---

## File Map

| Action | Fichier |
|--------|---------|
| Modify | `src/shared/components/AppButton.tsx` |
| Modify | `src/shared/components/Input.tsx` |
| Create | `src/shared/components/BackButton.tsx` |
| Modify | `src/features/onboarding/PhoneEntryScreen.tsx` |
| Modify | `src/features/onboarding/SignupClientScreen.tsx` |
| Modify | `src/features/onboarding/SignupWorkerScreen.tsx` |
| Modify | `src/features/onboarding/WelcomeScreen.tsx` |
| Modify | `src/features/worker/WorkerHomeScreen.tsx` |
| Modify | `src/features/client/ClientHomeScreen.tsx` |
| Modify | `src/features/profile/ProfileScreen.tsx` |
| Modify | `src/features/client/RequestDetailsScreen.tsx` |

---

## Task 1 — Fix AppButton

**Files:**
- Modify: `src/shared/components/AppButton.tsx`

Corrections : `minHeight` 50 → 52 (default) et 36 → 38 (small), `fontWeight: "600"` sur le label small, pressed state ajoute `opacity: 0.85`.

- [ ] **Étape 1 : Ouvrir le fichier et localiser les styles**

  Lire `src/shared/components/AppButton.tsx`. Repérer les lignes :
  - `base: { minHeight: 50 … }` (ligne ~79)
  - `small: { minHeight: 36 … }` (ligne ~88)
  - `pressed: { transform: [{ scale: 0.97 }] }` (ligne ~93)
  - `labelSmall: { fontSize: 13 }` (ligne ~96)

- [ ] **Étape 2 : Appliquer les corrections**

  Remplacer le bloc `StyleSheet.create` (lignes 77-97) par :

  ```typescript
  const styles = StyleSheet.create({
    base: {
      minHeight: 52,
      borderRadius: radii.md,
      paddingHorizontal: 18,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    small: {
      minHeight: 38,
      paddingHorizontal: 14,
      borderRadius: radii.sm,
    },
    disabled: { opacity: 0.45 },
    pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
    icon: { alignItems: "center", justifyContent: "center" },
    label: { fontSize: 15, fontWeight: "700" },
    labelSmall: { fontSize: 13, fontWeight: "600" },
  });
  ```

- [ ] **Étape 3 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur liée à AppButton.

- [ ] **Étape 4 : Commit**

  ```bash
  rtk git add src/shared/components/AppButton.tsx && rtk git commit -m "fix(ui): AppButton — 52px height, 38px small, pressed opacity, label fontWeight"
  ```

---

## Task 2 — Fix Input

**Files:**
- Modify: `src/shared/components/Input.tsx`

Corrections : `borderRadius` radii.xl → radii.md, couleur d'erreur `"#d12b20"` → `colors.danger` via `useColors()`.

- [ ] **Étape 1 : Changer borderRadius dans la StyleSheet**

  Dans `src/shared/components/Input.tsx`, ligne ~65, remplacer :
  ```typescript
  row: {
    height: 52,
    borderRadius: radii.xl,
  ```
  par :
  ```typescript
  row: {
    height: 52,
    borderRadius: radii.md,
  ```

- [ ] **Étape 2 : Retirer la couleur hardcodée de la StyleSheet**

  Ligne ~92, remplacer :
  ```typescript
  error: { ...typography.caption, color: "#d12b20" },
  ```
  par :
  ```typescript
  error: { ...typography.caption },
  ```

- [ ] **Étape 3 : Appliquer la couleur d'erreur en inline**

  Dans le JSX (ligne ~55), remplacer :
  ```tsx
  {error ? <Text style={styles.error}>{error}</Text> : null}
  ```
  par :
  ```tsx
  {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
  ```

- [ ] **Étape 4 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 5 : Commit**

  ```bash
  rtk git add src/shared/components/Input.tsx && rtk git commit -m "fix(ui): Input — radii.md border radius, colors.danger for error"
  ```

---

## Task 3 — Créer BackButton

**Files:**
- Create: `src/shared/components/BackButton.tsx`

Icône native selon l'OS (`chevron-back` iOS / `arrow-back` Android), couleur `colors.primary`, taille 24, `hitSlop={12}`.

- [ ] **Étape 1 : Créer le fichier**

  Créer `src/shared/components/BackButton.tsx` avec ce contenu exact :

  ```tsx
  import { Ionicons } from "@expo/vector-icons";
  import { Platform, Pressable, type StyleProp, type ViewStyle } from "react-native";
  import { useColors } from "@/shared/theme/ThemeContext";

  type BackButtonProps = {
    onPress: () => void;
    style?: StyleProp<ViewStyle>;
  };

  export function BackButton({ onPress, style }: BackButtonProps) {
    const colors = useColors();
    const iconName = Platform.OS === "ios" ? "chevron-back" : "arrow-back";

    return (
      <Pressable onPress={onPress} hitSlop={12} style={style}>
        <Ionicons name={iconName} size={24} color={colors.primary} />
      </Pressable>
    );
  }
  ```

- [ ] **Étape 2 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 3 : Commit**

  ```bash
  rtk git add src/shared/components/BackButton.tsx && rtk git commit -m "feat(ui): add BackButton shared component (platform-adaptive icon)"
  ```

---

## Task 4 — PhoneEntryScreen : BackButton + useColors()

**Files:**
- Modify: `src/features/onboarding/PhoneEntryScreen.tsx`

Remplacer `Pressable` + texte `"← Retour"` par `BackButton`, migrer l'import statique `colors` → `useColors()`, aligner les tokens visuels du container custom sur `Input`.

- [ ] **Étape 1 : Mettre à jour les imports**

  Remplacer le bloc d'imports existant par :

  ```typescript
  import { useNavigation } from "@react-navigation/native";
  import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
  import { useState } from "react";
  import { Image, StyleSheet, Text, TextInput, View } from "react-native";
  import { z } from "zod";
  import { useRequestOtp } from "@/core/auth/useRequestOtp";
  import type { AuthStackParamList } from "@/core/navigation/types";
  import { AppButton } from "@/shared/components/AppButton";
  import { BackButton } from "@/shared/components/BackButton";
  import { Screen } from "@/shared/components/Screen";
  import { useColors } from "@/shared/theme/ThemeContext";
  import { radii, spacing } from "@/shared/theme/spacing";
  import { typography } from "@/shared/theme/typography";
  ```

  Changements clés : `Pressable` retiré de react-native, `BackButton` ajouté, `import { colors }` remplacé par `useColors`.

- [ ] **Étape 2 : Ajouter useColors() dans le composant**

  Dans `PhoneEntryScreen()`, après `const navigation = useNavigation<Nav>();`, ajouter :
  ```typescript
  const colors = useColors();
  ```

- [ ] **Étape 3 : Remplacer le back button dans le JSX**

  Remplacer :
  ```tsx
  <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
    <Text style={styles.backText}>{"← Retour"}</Text>
  </Pressable>
  ```
  par :
  ```tsx
  <BackButton onPress={() => navigation.goBack()} style={styles.back} />
  ```

- [ ] **Étape 4 : Passer les couleurs en inline dans le JSX**

  Remplacer les éléments texte statiques :
  ```tsx
  <Text style={styles.title}>{"Mon numéro"}</Text>
  <Text style={styles.subtitle}>
    {"Entrez votre numéro pour recevoir un code de vérification par SMS."}
  </Text>
  ```
  par :
  ```tsx
  <Text style={[styles.title, { color: colors.text }]}>{"Mon numéro"}</Text>
  <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
    {"Entrez votre numéro pour recevoir un code de vérification par SMS."}
  </Text>
  ```

  Remplacer le container phoneRow :
  ```tsx
  <View style={styles.phoneRow}>
  ```
  par :
  ```tsx
  <View style={[styles.phoneRow, { borderColor: colors.border, backgroundColor: colors.surface }]}>
  ```

  Remplacer le divider :
  ```tsx
  <View style={styles.divider} />
  ```
  par :
  ```tsx
  <View style={[styles.divider, { backgroundColor: colors.border }]} />
  ```

  Remplacer le prefixText :
  ```tsx
  <Text style={styles.prefixText}>{"+224"}</Text>
  ```
  par :
  ```tsx
  <Text style={[styles.prefixText, { color: colors.text }]}>{"+224"}</Text>
  ```

  Le `TextInput` a déjà `style={styles.digitInput}` — ajouter la couleur inline :
  ```tsx
  style={[styles.digitInput, { color: colors.text }]}
  ```

  Remplacer la ligne d'erreur :
  ```tsx
  {(validationError ?? requestOtp.error?.message) ? (
    <Text style={styles.errorText}>{validationError ?? requestOtp.error?.message}</Text>
  ) : null}
  ```
  par :
  ```tsx
  {(validationError ?? requestOtp.error?.message) ? (
    <Text style={[styles.errorText, { color: colors.danger }]}>{validationError ?? requestOtp.error?.message}</Text>
  ) : null}
  ```

- [ ] **Étape 5 : Nettoyer la StyleSheet**

  Remplacer le bloc `StyleSheet.create` par :

  ```typescript
  const styles = StyleSheet.create({
    screen: { flex: 1, paddingTop: spacing.lg },
    back: { marginBottom: spacing.xxl },
    content: { flex: 1, justifyContent: "center" },
    logo: { width: 200, height: 48, alignSelf: "center", marginBottom: spacing.xxl },
    title: { ...typography.title, marginBottom: spacing.sm },
    subtitle: { ...typography.body, marginBottom: spacing.xl },
    phoneRow: {
      height: 52,
      flexDirection: "row",
      alignItems: "center",
      borderRadius: radii.md,
      borderWidth: 1,
      alignSelf: "stretch",
      marginBottom: spacing.md,
    },
    prefix: { paddingHorizontal: spacing.md },
    prefixText: { ...typography.body },
    divider: { width: 1, height: 24, marginRight: spacing.md },
    digitInput: {
      flex: 1,
      paddingRight: spacing.lg,
      ...typography.body,
    },
    errorText: { ...typography.caption, textAlign: "center", marginBottom: spacing.sm },
    cta: { marginBottom: spacing.lg },
  });
  ```

- [ ] **Étape 6 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 7 : Commit**

  ```bash
  rtk git add src/features/onboarding/PhoneEntryScreen.tsx && rtk git commit -m "fix(ui): PhoneEntryScreen — BackButton, useColors(), aligned container tokens"
  ```

---

## Task 5 — SignupClientScreen : BackButton + useColors()

**Files:**
- Modify: `src/features/onboarding/SignupClientScreen.tsx`

- [ ] **Étape 1 : Mettre à jour les imports**

  Remplacer le bloc d'imports par :

  ```typescript
  import { useNavigation } from "@react-navigation/native";
  import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
  import { useState } from "react";
  import { StyleSheet, Text, View } from "react-native";
  import { z } from "zod";
  import { useAuth } from "@/core/auth";
  import type { OnboardingStackParamList } from "@/core/navigation/types";
  import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
  import { AppButton } from "@/shared/components/AppButton";
  import { BackButton } from "@/shared/components/BackButton";
  import { Input } from "@/shared/components/Input";
  import { Screen } from "@/shared/components/Screen";
  import { useColors } from "@/shared/theme/ThemeContext";
  import { spacing } from "@/shared/theme/spacing";
  import { typography } from "@/shared/theme/typography";
  ```

- [ ] **Étape 2 : Ajouter useColors() dans le composant**

  Dans `SignupClientScreen()`, après `const { user, markOnboardingComplete } = useAuth();`, ajouter :
  ```typescript
  const colors = useColors();
  ```

- [ ] **Étape 3 : Remplacer le back button et les couleurs dans le JSX**

  Remplacer :
  ```tsx
  <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
    <Text style={styles.backText}>{"← Retour"}</Text>
  </Pressable>

  <Text style={styles.title}>{"Mon profil client"}</Text>
  <Text style={styles.subtitle}>
    {"Quelques informations pour personnaliser votre expérience."}
  </Text>
  ```
  par :
  ```tsx
  <BackButton onPress={() => navigation.goBack()} style={styles.back} />

  <Text style={[styles.title, { color: colors.text }]}>{"Mon profil client"}</Text>
  <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
    {"Quelques informations pour personnaliser votre expérience."}
  </Text>
  ```

  Remplacer la ligne d'erreur :
  ```tsx
  {error ? <Text style={styles.errorText}>{error}</Text> : null}
  ```
  par :
  ```tsx
  {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}
  ```

- [ ] **Étape 4 : Nettoyer la StyleSheet**

  Remplacer le bloc `StyleSheet.create` par :

  ```typescript
  const styles = StyleSheet.create({
    screen: { paddingTop: spacing.lg },
    back: { marginBottom: spacing.xxl },
    title: { ...typography.title, marginBottom: spacing.sm },
    subtitle: { ...typography.body, marginBottom: spacing.xxxl },
    form: { gap: spacing.lg, marginBottom: spacing.xl },
    errorText: { ...typography.caption, textAlign: "center", marginBottom: spacing.md },
    cta: { marginBottom: spacing.xl },
  });
  ```

- [ ] **Étape 5 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 6 : Commit**

  ```bash
  rtk git add src/features/onboarding/SignupClientScreen.tsx && rtk git commit -m "fix(ui): SignupClientScreen — BackButton, useColors()"
  ```

---

## Task 6 — SignupWorkerScreen : BackButton + useColors()

**Files:**
- Modify: `src/features/onboarding/SignupWorkerScreen.tsx`

- [ ] **Étape 1 : Mettre à jour les imports**

  Remplacer le bloc d'imports par :

  ```typescript
  import { useNavigation } from "@react-navigation/native";
  import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
  import { useState } from "react";
  import { StyleSheet, Text, View } from "react-native";
  import { z } from "zod";
  import { useAuth } from "@/core/auth";
  import type { OnboardingStackParamList } from "@/core/navigation/types";
  import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
  import { AppButton } from "@/shared/components/AppButton";
  import { BackButton } from "@/shared/components/BackButton";
  import { Input } from "@/shared/components/Input";
  import { Screen } from "@/shared/components/Screen";
  import { useColors } from "@/shared/theme/ThemeContext";
  import { spacing } from "@/shared/theme/spacing";
  import { typography } from "@/shared/theme/typography";
  ```

- [ ] **Étape 2 : Ajouter useColors() dans le composant**

  Dans `SignupWorkerScreen()`, après `const { user, markOnboardingComplete } = useAuth();`, ajouter :
  ```typescript
  const colors = useColors();
  ```

- [ ] **Étape 3 : Remplacer le back button et les couleurs dans le JSX**

  Remplacer :
  ```tsx
  <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
    <Text style={styles.backText}>{"← Retour"}</Text>
  </Pressable>

  <Text style={styles.title}>{"Mon profil prestataire"}</Text>
  <Text style={styles.subtitle}>
    {"Ces informations aident les clients à vous trouver et à vous contacter."}
  </Text>
  ```
  par :
  ```tsx
  <BackButton onPress={() => navigation.goBack()} style={styles.back} />

  <Text style={[styles.title, { color: colors.text }]}>{"Mon profil prestataire"}</Text>
  <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
    {"Ces informations aident les clients à vous trouver et à vous contacter."}
  </Text>
  ```

  Remplacer la ligne d'erreur :
  ```tsx
  {error ? <Text style={styles.errorText}>{error}</Text> : null}
  ```
  par :
  ```tsx
  {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}
  ```

- [ ] **Étape 4 : Nettoyer la StyleSheet**

  Remplacer le bloc `StyleSheet.create` par :

  ```typescript
  const styles = StyleSheet.create({
    screen: { paddingTop: spacing.lg },
    back: { marginBottom: spacing.xxl },
    title: { ...typography.title, marginBottom: spacing.sm },
    subtitle: { ...typography.body, marginBottom: spacing.xxxl },
    form: { gap: spacing.lg, marginBottom: spacing.xl },
    errorText: { ...typography.caption, textAlign: "center", marginBottom: spacing.md },
    cta: { marginBottom: spacing.xl },
  });
  ```

- [ ] **Étape 5 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 6 : Commit**

  ```bash
  rtk git add src/features/onboarding/SignupWorkerScreen.tsx && rtk git commit -m "fix(ui): SignupWorkerScreen — BackButton, useColors()"
  ```

---

## Task 7 — WelcomeScreen : useColors()

**Files:**
- Modify: `src/features/onboarding/WelcomeScreen.tsx`

- [ ] **Étape 1 : Mettre à jour les imports**

  Remplacer :
  ```typescript
  import { colors } from "@/shared/theme/colors";
  ```
  par :
  ```typescript
  import { useColors } from "@/shared/theme/ThemeContext";
  ```

- [ ] **Étape 2 : Ajouter useColors() dans le composant**

  Dans `WelcomeScreen()`, après `const { setDemoRole } = useAuth();`, ajouter :
  ```typescript
  const colors = useColors();
  ```

- [ ] **Étape 3 : Passer les couleurs en inline dans le JSX**

  Remplacer :
  ```tsx
  <Text style={styles.heroTitle}>{"Services à domicile,\nsans friction."}</Text>
  <Text style={styles.heroSub}>
    {"Trouvez un artisan disponible près de vous, suivez son arrivée, validez quand c'est fait."}
  </Text>
  ```
  par :
  ```tsx
  <Text style={[styles.heroTitle, { color: colors.text }]}>{"Services à domicile,\nsans friction."}</Text>
  <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
    {"Trouvez un artisan disponible près de vous, suivez son arrivée, validez quand c'est fait."}
  </Text>
  ```

  Remplacer :
  ```tsx
  <Text style={styles.demoNote}>Mode démo — choisissez un rôle</Text>
  ```
  par :
  ```tsx
  <Text style={[styles.demoNote, { color: colors.textTertiary }]}>Mode démo — choisissez un rôle</Text>
  ```

  Remplacer :
  ```tsx
  <Text style={styles.legal}>
    {"En continuant, vous acceptez les conditions d'utilisation."}
  </Text>
  ```
  par :
  ```tsx
  <Text style={[styles.legal, { color: colors.textTertiary }]}>
    {"En continuant, vous acceptez les conditions d'utilisation."}
  </Text>
  ```

- [ ] **Étape 4 : Nettoyer la StyleSheet**

  Remplacer le bloc `StyleSheet.create` par :

  ```typescript
  const styles = StyleSheet.create({
    screen: {
      flex: 1,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xxl,
    },
    hero: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    logo: { width: 240, height: 56, marginBottom: spacing.xxxl },
    heroTitle: {
      ...typography.display,
      marginBottom: spacing.lg,
      alignSelf: "stretch",
    },
    heroSub: {
      ...typography.bodyLarge,
      marginBottom: spacing.xl,
      alignSelf: "stretch",
    },
    actions: { gap: spacing.md, alignSelf: "stretch" },
    demoNote: {
      ...typography.caption,
      textAlign: "center",
      marginBottom: spacing.xs,
    },
    legal: {
      ...typography.caption,
      textAlign: "center",
      marginTop: spacing.sm,
    },
  });
  ```

- [ ] **Étape 5 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 6 : Commit**

  ```bash
  rtk git add src/features/onboarding/WelcomeScreen.tsx && rtk git commit -m "fix(ui): WelcomeScreen — useColors()"
  ```

---

## Task 8 — WorkerHomeScreen : retirer minHeight override

**Files:**
- Modify: `src/features/worker/WorkerHomeScreen.tsx`

Le style `actionBtn: { flex: 1, minHeight: 44 }` écrase la hauteur 52px d'AppButton.

- [ ] **Étape 1 : Corriger le style actionBtn**

  Dans le bloc `StyleSheet.create`, remplacer :
  ```typescript
  actionBtn: { flex: 1, minHeight: 44 },
  ```
  par :
  ```typescript
  actionBtn: { flex: 1 },
  ```

- [ ] **Étape 2 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 3 : Commit**

  ```bash
  rtk git add src/features/worker/WorkerHomeScreen.tsx && rtk git commit -m "fix(ui): WorkerHomeScreen — remove minHeight override on actionBtn"
  ```

---

## Task 9 — ClientHomeScreen : unifier pressed state

**Files:**
- Modify: `src/features/client/ClientHomeScreen.tsx`

La règle pour les grandes cartes est `{ opacity: 0.85 }` uniquement.

- [ ] **Étape 1 : Corriger styles.pressed**

  Dans le bloc `StyleSheet.create`, remplacer :
  ```typescript
  pressed: { opacity: 0.75 },
  ```
  par :
  ```typescript
  pressed: { opacity: 0.85 },
  ```

- [ ] **Étape 2 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 3 : Commit**

  ```bash
  rtk git add src/features/client/ClientHomeScreen.tsx && rtk git commit -m "fix(ui): ClientHomeScreen — unified pressed opacity 0.85"
  ```

---

## Task 10 — ProfileScreen : unifier pressed state

**Files:**
- Modify: `src/features/profile/ProfileScreen.tsx`

- [ ] **Étape 1 : Corriger styles.pressed**

  Dans le bloc `StyleSheet.create`, remplacer :
  ```typescript
  pressed: { opacity: 0.7 },
  ```
  par :
  ```typescript
  pressed: { opacity: 0.85 },
  ```

- [ ] **Étape 2 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 3 : Commit**

  ```bash
  rtk git add src/features/profile/ProfileScreen.tsx && rtk git commit -m "fix(ui): ProfileScreen — unified pressed opacity 0.85"
  ```

---

## Task 11 — RequestDetailsScreen : unifier pressed state

**Files:**
- Modify: `src/features/client/RequestDetailsScreen.tsx`

- [ ] **Étape 1 : Corriger styles.pressed**

  Dans le bloc `StyleSheet.create` (vers la ligne 795), remplacer :
  ```typescript
  pressed: { opacity: 0.72 },
  ```
  par :
  ```typescript
  pressed: { opacity: 0.85 },
  ```

- [ ] **Étape 2 : Vérifier TypeScript**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur.

- [ ] **Étape 3 : Commit**

  ```bash
  rtk git add src/features/client/RequestDetailsScreen.tsx && rtk git commit -m "fix(ui): RequestDetailsScreen — unified pressed opacity 0.85"
  ```

---

## Task 12 — Vérification finale

- [ ] **Étape 1 : TypeScript clean**

  ```bash
  npx tsc --noEmit
  ```

  Attendu : 0 erreur sur l'ensemble du projet.

- [ ] **Étape 2 : Checklist spec**

  Vérifier chaque critère de succès de la spec :

  | Critère | Vérifié ? |
  |---------|-----------|
  | AppButton et Input ont la même hauteur (52px) et même rayon (10px) | |
  | Aucun fichier n'importe `colors` statique parmi les fichiers modifiés | |
  | Aucun texte `"← Retour"` dans les écrans | |
  | Aucune couleur hardcodée dans les composants partagés | |
  | Un seul pattern pressed dans toute l'app | |
  | `npx tsc --noEmit` passe | |

  Pour vérifier l'import statique :
  ```bash
  grep -r "from \"@/shared/theme/colors\"" src/features/onboarding/ src/features/worker/WorkerHomeScreen.tsx src/features/onboarding/WelcomeScreen.tsx
  ```
  Attendu : 0 résultat.

  Pour vérifier les textes retour :
  ```bash
  grep -r "← Retour" src/
  ```
  Attendu : 0 résultat.

  Pour vérifier la couleur hardcodée dans les composants partagés :
  ```bash
  grep -r "#d12b20" src/shared/
  ```
  Attendu : 0 résultat.
