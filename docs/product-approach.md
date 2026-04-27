# Approche Produit WalyConnect Mobile

## Nouvelle philosophie

WalyConnect devient une application mobile de services à la demande. Le coeur du produit n'est plus une offre d'emploi publiée puis une candidature, mais une mise en relation rapide entre :

- un client qui a un problème concret maintenant ou bientôt ;
- un travailleur disponible, proche, compétent et identifiable.

## Rôles

### Client

- Crée une demande par catégorie.
- Ajoute description, adresse, urgence et photos.
- Reçoit une proposition de travailleur proche.
- Réserve, suit l'intervention, échange par message.
- Valide le travail et note le travailleur.

### Travailleur

- Crée son profil métier.
- Déclare ses catégories, zones, rayon et disponibilité.
- Reçoit des demandes proches.
- Accepte ou refuse rapidement.
- Marque les étapes : en route, arrivé, terminé.
- Valide la fin de mission et reçoit une note.

## Statuts de mission

```txt
draft -> searching -> proposed -> accepted -> en_route -> arrived -> in_progress -> worker_done -> client_confirmed -> closed
```

Statuts exceptionnels :

```txt
cancelled
disputed
```

## MVP recommandé

1. Authentification par téléphone/email.
2. Profil client simple.
3. Profil travailleur avec catégories, rayon, ville, disponibilité.
4. Création de demande client.
5. Recherche de travailleurs disponibles par catégorie et distance.
6. Acceptation travailleur.
7. Suivi de mission.
8. Validation bilatérale.
9. Note et historique.

## Points d'attention

- La recherche de proximité doit être côté Supabase avec PostGIS, pas seulement filtrée dans l'app.
- La disponibilité travailleur doit expirer si la position n'est pas fraîche.
- Les statuts doivent rester stricts pour éviter les missions bloquées.
- Le paiement peut venir après le MVP, mais le modèle de données garde `estimated_price` et `final_price`.
- Une console admin web restera utile pour vérification, litiges et modération.
