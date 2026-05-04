# Authentification WalyConnect — Design Spec

**Date :** 2026-05-04
**Statut :** Approuvé

## Contexte

Les écrans d'authentification (WelcomeScreen, LoginScreen, SignupRoleScreen, SignupClientScreen, SignupWorkerScreen), la logique de base (AuthProvider, useSignIn, useSignUp) et les guards de navigation (RootNavigator) sont déjà en place. Ce spec couvre les pièces manquantes pour que le flux soit complet et fonctionnel avec Supabase.

## Périmètre

1. Confirmation email — bannière persistante + blocage des actions sensibles
2. Flux "Mot de passe oublié" — ForgotPasswordScreen + ResetPasswordScreen
3. Deep links — scheme `walyconnect://` pour les redirects Supabase
4. Initialisation `worker_profiles` au signup artisan

---

## 1. Confirmation email

### Comportement

- À l'inscription, Supabase crée une session **immédiatement**. Dans le dashboard Supabase, **"Confirm email" doit être OFF** — ce réglage désactive uniquement le blocage de connexion ; Supabase envoie quand même l'email de confirmation, et `email_confirmed_at` reste `null` jusqu'au clic.
- Après `supabase.auth.signUp()`, appeler `supabase.auth.resend({ type: 'signup', email })` garantit l'envoi de l'email même si le SDK ne le fait pas automatiquement dans cette configuration.
- Tant que non confirmé, une bannière s'affiche sur tous les écrans de l'app.
- Deux actions spécifiques sont bloquées jusqu'à confirmation :
  - **Client** : poster une nouvelle demande de service
  - **Artisan** : activer le toggle "disponible"

### AuthProvider — ajouts

```ts
emailConfirmed: boolean  // dérivé de session?.user.email_confirmed_at != null
resendConfirmationEmail: () => Promise<void>  // supabase.auth.resend({ type: 'signup', email })
```

`onAuthStateChange` gère automatiquement l'event `USER_UPDATED` quand l'utilisateur confirme son email — `emailConfirmed` passe à `true` sans intervention supplémentaire.

### EmailConfirmationBanner

**Fichier :** `src/shared/components/EmailConfirmationBanner.tsx`

- S'affiche en haut de chaque écran connecté quand `!emailConfirmed`
- Affiche l'adresse email partielle (ex. `you@mail.com`) pour rassurer l'utilisateur
- Bouton "Renvoyer l'email →" appelle `resendConfirmationEmail()`
- Disparaît automatiquement quand `emailConfirmed` devient `true`
- Style : fond orange doux (`#FFF7ED`), cohérent avec le thème existant

### useRequireEmailConfirmed

**Fichier :** `src/core/auth/useRequireEmailConfirmed.ts`

```ts
// Retourne une fonction guard qui :
// - si emailConfirmed → exécute l'action passée en paramètre
// - sinon → affiche un bottom sheet "Confirmez votre email pour continuer"
//           avec bouton "Renvoyer l'email"
function useRequireEmailConfirmed(): (action: () => void) => void
```

Usage dans ClientHomeScreen (CTA "Poster une demande") et WorkerHomeScreen (toggle "Disponible"). Le CTA est visible mais grisé avec une icône 🔒 quand non confirmé — il n'est pas caché.

---

## 2. Flux "Mot de passe oublié"

### Écrans

**ForgotPasswordScreen** — `src/features/onboarding/ForgotPasswordScreen.tsx`

- Même structure visuelle que LoginScreen (← Retour, logo, typography.title, Input, AppButton)
- Champ email + bouton "Envoyer le lien"
- Appelle `supabase.auth.resetPasswordForEmail(email, { redirectTo: 'walyconnect://auth/reset' })`
- Après envoi : bascule vers un état "email envoyé" dans le même écran (pas de navigation) — icône 📬, texte explicatif, bouton "Renvoyer l'email", lien "← Retour à la connexion"
- Accessible depuis LoginScreen via un lien "Mot de passe oublié ?"

**ResetPasswordScreen** — `src/features/onboarding/ResetPasswordScreen.tsx`

- S'ouvre en modal natif (présenté par-dessus l'app, accessible aussi quand l'utilisateur est connecté)
- Champs : "Nouveau mot de passe" + "Confirmer le mot de passe" (validation min. 8 caractères, correspondance)
- Appelle `supabase.auth.updateUser({ password: newPassword })`
- Après succès : ferme le modal, l'utilisateur reste connecté

### Navigation

`ResetPasswordScreen` est ajouté à `RootStackParamList` (pas à `AuthStackParamList`) — il doit être accessible quel que soit l'état d'authentification.

```ts
// types.ts
RootStackParamList {
  ...
  ResetPassword: undefined
}
```

---

## 3. Deep links

### Configuration app.json

```json
{
  "expo": {
    "scheme": "walyconnect"
  }
}
```

### URLs Supabase

| Usage | URL |
|---|---|
| Confirmation email | `walyconnect://auth/confirm` |
| Réinitialisation mot de passe | `walyconnect://auth/reset` |

Ces URLs sont à ajouter dans **Supabase Dashboard → Auth → URL Configuration → Redirect URLs**.

### Gestion dans RootNavigator

`RootNavigator` écoute les deep links via `Linking.addEventListener('url', handler)` et `Linking.getInitialURL()`.

- **`walyconnect://auth/confirm`** : Supabase encode les tokens dans le fragment URL (`#access_token=...&refresh_token=...&type=signup`) ou via un code PKCE (`?code=...`) selon la configuration du projet. L'implémentation doit gérer les deux : tenter `supabase.auth.exchangeCodeForSession(code)` si un `code` est présent, sinon parser le fragment et appeler `supabase.auth.setSession({ access_token, refresh_token })`. `onAuthStateChange` émet `USER_UPDATED` → `emailConfirmed` passe à `true`.
- **`walyconnect://auth/reset`** : même logique d'échange de token/code, puis navigation vers `ResetPassword` (modal).

`expo-linking` est utilisé pour le parsing d'URL — déjà disponible dans Expo sans installation supplémentaire.

---

## 4. Initialisation worker_profiles

À la fin de `useSignUp.mutationFn`, après `supabase.auth.signUp()` réussi :

```ts
if (accountType === 'worker') {
  await supabase.from('worker_profiles').insert({
    user_id: data.user.id,
    headline: specialty,       // spécialité saisie au signup
    is_available: false,
    verification_status: 'pending',
  })
}
```

Si l'insert échoue, **ne pas faire échouer le signup** — l'utilisateur auth existe déjà dans `auth.users` à ce stade, une nouvelle tentative produirait une erreur "email déjà utilisé". À la place : logger l'erreur silencieusement, l'utilisateur reste connecté. `WorkerHomeScreen` ajoute un fallback : si aucune ligne `worker_profiles` n'est trouvée au chargement, tenter de la créer à ce moment-là.

---

## Fichiers modifiés

| Fichier | Modification |
|---|---|
| `app.json` | `"scheme": "walyconnect"` |
| `src/core/auth/AuthProvider.tsx` | +`emailConfirmed`, +`resendConfirmationEmail` |
| `src/core/auth/useSignUp.ts` | +insert `worker_profiles` si artisan |
| `src/core/auth/index.ts` | +export `useRequireEmailConfirmed` |
| `src/core/navigation/types.ts` | +`ResetPassword` dans `RootStackParamList`, +`ForgotPassword` dans `AuthStackParamList` |
| `src/core/navigation/RootNavigator.tsx` | +`ResetPasswordScreen`, +gestion deep links |
| `src/features/onboarding/LoginScreen.tsx` | +lien "Mot de passe oublié ?" |
| `src/features/client/ClientHomeScreen.tsx` | +`useRequireEmailConfirmed` sur le CTA principal |
| `src/features/worker/WorkerHomeScreen.tsx` | +`useRequireEmailConfirmed` sur le toggle disponible |

## Nouveaux fichiers

| Fichier | Rôle |
|---|---|
| `src/shared/components/EmailConfirmationBanner.tsx` | Bannière persistante |
| `src/core/auth/useRequireEmailConfirmed.ts` | Hook de garde actions bloquées |
| `src/features/onboarding/ForgotPasswordScreen.tsx` | Saisie email + état succès |
| `src/features/onboarding/ResetPasswordScreen.tsx` | Nouveau mot de passe (modal) |

---

## Hors périmètre

- Authentification sociale (Google, Apple)
- Vérification de numéro de téléphone (OTP SMS)
- Validation/vérification manuelle des artisans (verification_status → 'verified')
