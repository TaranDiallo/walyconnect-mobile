# Paiement automatique — Design Spec
**Date :** 2026-05-31  
**Statut :** Approuvé, implémentation à venir  
**Contexte :** WalyConnect — marketplace de services à domicile, Conakry, Guinée (GNF)

---

## Principe directeur

WalyConnect n'est pas un portefeuille électronique. L'argent transite, il ne stagne pas.

> Le travailleur ne touche **jamais** au paiement dans l'app. Il fait son travail, l'argent arrive sur son téléphone. Son seul acte financier : entrer son numéro mobile money une seule fois.

---

## Modèle économique

- Le client paie **à l'acceptation du devis** (avant la mission)
- Le travailleur reçoit **automatiquement à la clôture** (aucune action requise)
- WalyConnect prélève sa **commission** au moment du décaissement
- Formule : `net_worker = receivedAmount_from_djomy - commission_walyconnect`

---

## Provider principal : Djomy (API v1.0)

Documentation : https://developers.djomy.africa/

### Authentification Djomy

```
POST /v1/auth
Header: X-API-KEY: <clientId>:<HMAC-SHA256(clientId, clientSecret)>
→ Bearer token (JWT)
```

Toutes les requêtes suivantes nécessitent :
- `Authorization: Bearer <jwt_token>`
- `X-API-KEY: <clientId>:<signature>`

### Méthodes de paiement disponibles en GN

| Code | Provider | Statut |
|---|---|---|
| `OM` | Orange Money | ✅ Disponible |
| `MOMO` | MTN MoMo | ✅ Disponible |
| `KULU` | Kulu / Digital Pay | ✅ Disponible |
| `PAYCARD` | PayCard | ⏳ Bientôt |
| `SOUTRA_MONEY` | Soutra Money | ⏳ Bientôt |
| `CARD` | VISA / MasterCard | ✅ Via portail uniquement |

### API de collection (client → WalyConnect)

**Endpoint préféré — direct sans redirection (OM/MOMO) :**
```
POST /v1/payments
{
  "paymentMethod": "OM",
  "payerIdentifier": "00224XXXXXXXXX",
  "amount": 100000,
  "countryCode": "GN",
  "description": "Mission: {titre}",
  "merchantPaymentReference": "wc-req-{request_id}",
  "metadata": { "request_id": "...", "worker_id": "..." }
}
```
→ Le client reçoit une notification push sur son app OM/MTN. Confirme en 2 taps. Pas de redirection.

**Endpoint alternatif — portail Djomy (KULU, VISA, multi-provider) :**
```
POST /v1/payments/gateway
```
→ Retourne une `redirectUrl`. Client confirme sur la page Djomy puis revient.

### Webhooks Djomy (collection)

Djomy envoie un POST sur l'URL configurée à chaque changement de statut.  
Vérification signature : `X-Webhook-Signature: v1:{HMAC-SHA256(payload, clientSecret)}`

| Événement | Action WalyConnect |
|---|---|
| `payment.created` | Enregistrement |
| `payment.pending` | Mise à jour statut |
| `payment.success` | → `payment_intents.status = collected`, débloquer la mission |
| `payment.failed` | → Notifier client, annuler si timeout |
| `payment.cancelled` | → Annuler la mission |

Payload `payment.success` contient :
```json
{
  "transactionId": "...",
  "paidAmount": 100000,
  "receivedAmount": 90000,
  "fees": 1000,
  "paymentMethod": "OM",
  "merchantPaymentReference": "wc-req-{request_id}",
  "payerIdentifier": "00224...",
  "currency": "GNF"
}
```

### API de décaissement (WalyConnect → travailleur)

**Point ouvert :** L'API publique Djomy ne documente pas d'endpoint de virement marchand-vers-utilisateur.

Deux scénarios à la mise en œuvre :

1. **Djomy propose une API de décaissement entreprise** (probable, à confirmer) → toute la chaîne passe par Djomy, une seule intégration.

2. **Djomy ne propose pas de décaissement** → intégrations directes par provider :
   - Orange Money B2C API (accord marchand Orange GN requis)
   - MTN MoMo Disbursement API (open developer portal : momodeveloper.mtn.com)

L'architecture Edge Function est conçue pour absorber les deux scénarios sans changement côté app.

---

## Base de données

### Nouvelles tables

```sql
-- Collecte client (une ligne par mission)
CREATE TABLE public.payment_intents (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id            uuid NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  client_id             uuid NOT NULL REFERENCES auth.users(id),
  gross_amount_gnf      numeric NOT NULL,         -- montant que paie le client
  commission_gnf        numeric NOT NULL,          -- commission WalyConnect
  net_amount_gnf        numeric NOT NULL,          -- = gross - commission → travailleur
  djomy_transaction_id  text,                      -- ID transaction Djomy
  merchant_reference    text UNIQUE,               -- "wc-req-{request_id}"
  payment_method        text NOT NULL,             -- 'OM' | 'MOMO' | 'KULU' | 'PAYCARD'
  status                text NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending','processing','collected','failed','refunded')),
  collected_at          timestamptz,
  metadata              jsonb NOT NULL DEFAULT '{}',
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

-- Versement travailleur (une ligne par mission)
CREATE TABLE public.disbursements (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_intent_id         uuid NOT NULL REFERENCES payment_intents(id),
  worker_id                 uuid NOT NULL REFERENCES auth.users(id),
  amount_gnf                numeric NOT NULL,       -- = payment_intent.net_amount_gnf
  payment_method            text NOT NULL,          -- méthode du travailleur
  phone_number              text NOT NULL,          -- son numéro mobile money
  provider_transaction_id   text,
  status                    text NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending','processing','completed','failed')),
  retry_count               integer NOT NULL DEFAULT 0,  -- max 3, délai 30min
  disbursed_at              timestamptz,
  metadata                  jsonb NOT NULL DEFAULT '{}',
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now()
);
```

### Table existante conservée

`wallet_transactions` reste intacte. Elle devient une **vue de lecture** pour l'historique UI (UNION des payment_intents collectés + disbursements complétés). Aucune migration destructive.

### Champ ajouté sur `service_requests`

```sql
ALTER TABLE service_requests ADD COLUMN payment_collected boolean NOT NULL DEFAULT false;
```

La mission ne passe en `en_route` que si `payment_collected = true`.

---

## Edge Functions Supabase (4 fonctions)

### 1. `payment-initiate`
**Déclencheur :** mission → `accepted`  
**Rôle :**
1. Lire `final_price` / `estimated_price` de la mission
2. Calculer commission, créer `payment_intents` en `pending`
3. Appeler `POST /v1/payments` (Djomy) avec numéro + méthode du client
4. Mettre à jour `djomy_transaction_id` et status → `processing`

### 2. `payment-webhook`
**Déclencheur :** POST entrant Djomy (URL publique Supabase)  
**Rôle :**
1. Vérifier `X-Webhook-Signature` (HMAC-SHA256)
2. `payment.success` → `payment_intents.status = collected`, `payment_collected = true` sur la mission
3. Notifier le travailleur : "Paiement sécurisé, vous pouvez partir"
4. Si mission déjà `closed` au moment du webhook → déclencher `payment-disburse`
5. `payment.failed` → notifier le client, démarrer timeout annulation (10 min)

### 3. `payment-disburse`
**Déclencheur :** mission → `closed` ET `payment_collected = true`  
**Rôle :**
1. Créer `disbursements` en `pending`
2. Appeler API de décaissement (Djomy marchand ou OM B2C / MTN MoMo selon provider)
3. Status → `processing`
4. Push notification travailleur : "Versement de {amount} GNF en cours"

### 4. `disbursement-webhook`
**Déclencheur :** callback provider de décaissement  
**Rôle :**
1. Vérifier signature
2. `completed` → `disbursements.status = completed`
3. Push notification travailleur : "Vous avez reçu {amount} GNF sur {méthode}"
4. `failed` → retry automatique si `retry_count < 3`, sinon alerte admin

---

## Cycle de vie mission — modification

```
draft → searching → proposed → accepted
                                   ↓
                          [payment-initiate appelé]
                          payment_intent: pending→processing
                                   ↓
                          [Webhook payment.success]
                          payment_collected = true
                          Notification travailleur
                                   ↓
              en_route → arrived → in_progress → worker_done → client_confirmed → closed
                                                                                    ↓
                                                                         [payment-disburse appelé]
                                                                         disbursement: pending→processing
                                                                                    ↓
                                                                         [Webhook disbursement success]
                                                                         "Vous avez reçu X GNF"
```

---

## Écran Portefeuille redessiné

L'onglet s'appelle désormais **"Paiements"** (ou "Mes gains").

**Supprimé :**
- Widget "Solde disponible"
- Bouton "Demander un retrait"
- Concept de solde dormant

**Conservé / ajouté :**
- Mode de réception (numéro mobile money, éditable)
- Liste chronologique des missions avec statut de paiement

```
┌────────────────────────────────────────┐
│  Paiements                             │
│  Vos gains par mission                 │
├────────────────────────────────────────┤
│  🟠 Orange Money · 00224 6XX XXX XX   │
│                              [Modifier]│
├────────────────────────────────────────┤
│  ✅ Fuite sous évier      80 000 GNF  │
│     Reçu · Aujourd'hui · Orange Money  │
│                                        │
│  ⏳ Installation électrique 65 000 GNF│
│     En cours · Mission active          │
│                                        │
│  ✅ Réparation robinet   170 000 GNF  │
│     Reçu · 4 mai · MTN MoMo           │
└────────────────────────────────────────┘
```

### Statuts affichés

| Statut | Icône | Label |
|---|---|---|
| `disbursement.pending` | ⏳ | En cours · Mission active |
| `disbursement.processing` | 🔄 | Versement en cours |
| `disbursement.completed` | ✅ | Reçu · {date} · {méthode} |
| `disbursement.failed` | ❌ | Échec · Contacter le support |

---

## Onboarding paiement travailleur

Au premier login ou avant la première mission acceptée :
- L'app demande de renseigner méthode + numéro mobile money
- Champ déjà présent : `worker_profiles.payment_method` + `worker_profiles.payment_number`
- Si absent au moment d'une clôture → disbursement mis en `pending`, push notification pour compléter le profil

---

## Gestion des cas d'erreur

| Cas | Comportement |
|---|---|
| Client ne confirme pas dans 10 min | Annulation de la mission, notification client et travailleur |
| Paiement client échoué | Relance unique, puis annulation avec notification |
| Décaissement échoué | 3 retries automatiques (délai 30 min), puis alerte admin |
| Numéro travailleur invalide | Disbursement bloqué en `pending`, notification travailleur pour corriger |
| Webhook reçu avec signature invalide | Ignoré silencieusement (log interne) |

---

## Variables d'environnement requises

```
DJOMY_CLIENT_ID=
DJOMY_CLIENT_SECRET=
DJOMY_BASE_URL=https://api.djomy.africa  # à confirmer
DJOMY_WEBHOOK_URL=https://{project}.supabase.co/functions/v1/payment-webhook
WALYCONNECT_COMMISSION_RATE=0.10         # 10% par défaut, ajustable
```

---

## Points ouverts avant implémentation

1. **Confirmer avec Djomy** l'existence d'une API de décaissement marchand-vers-utilisateur (endpoint non documenté publiquement)
2. **Taux de commission** définitif WalyConnect (actuellement 10% dans ce design)
3. **Timeout paiement client** : 10 minutes est-il adapté au contexte Guinée ?
4. **Remboursement** : politique si mission annulée après paiement collecté (hors scope MVP)
