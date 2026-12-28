# Système de management (ISO 27001, clauses 4 à 10)

Une page par partie suffit pour une petite structure. Un document non signé ou non daté ne compte pas.

## 1. Contexte et périmètre (4)

- Produit, clients, pays, activité :
- Parties intéressées et ce qu'elles exigent (clients, autorités, prestataires, assureur) :
- Changement climatique : pertinent ou non, et pourquoi :
- **Dans le périmètre** :
- **Hors périmètre**, avec la raison et l'interface :

## 2. Politique (5)

> [Entreprise] protège les données que ses clients lui confient. Elle respecte la loi et ses contrats, traite ses risques par ordre de gravité, ne promet que ce qu'elle prouve, et s'améliore à chaque incident.

Approuvée par : · Le : · Prochaine revue :

| Rôle                                                      | Personne | Suppléant |
| --------------------------------------------------------- | -------- | --------- |
| Direction, accepte les risques                            |          |           |
| Sécurité                                                  |          |           |
| Protection des données                                    |          |           |
| Audit interne (**personne extérieure au travail audité**) |          |           |

## 3. Risques et applicabilité (6.1)

[Analyse des risques](analyse-risques.md), [plan de traitement](plan-traitement.md), SoA générée puis relue. Risque restant accepté par :

## 4. Objectifs (6.2, 9.1)

| Objectif                                    | Mesure         | Cible      | Relevé | Date |
| ------------------------------------------- | -------------- | ---------- | ------ | ---- |
| Aucun P0 en écart                           | `verifier.mjs` | 0          |        |      |
| Vulnérabilité critique corrigée             | Délai          | 7 jours    |        |      |
| Restauration complète                       | Durée          | < objectif |        |      |
| Incidents dont la cause a produit une garde | Part           | 100 %      |        |      |
| Personnes formées dans l'année              | Part           | 100 %      |        |      |

## 5. Compétence et documents (7)

Registre des formations (personne, sujet, date). Documents versionnés dans le dépôt, avec propriétaire et date de revue.

## 6. Audit interne (9.2)

| Date | Périmètre | Auditeur | Lien avec le travail audité | Constats | Suite |
| ---- | --------- | -------- | --------------------------- | -------- | ----- |

## 7. Revue de direction (9.3)

Une fois par an au moins. Ordre du jour imposé :

- [ ] Suites de la revue précédente
- [ ] Changements du contexte et des attentes
- [ ] Écarts, mesures, audits, objectifs
- [ ] Retours des clients et des autorités
- [ ] Risques et état du plan de traitement
- [ ] Améliorations possibles

Décisions, moyens accordés, signature :

## 8. Écarts et amélioration (10)

| Écart | Cause racine | Correction | Même cause ailleurs ? | Vérifié en production le |
| ----- | ------------ | ---------- | --------------------- | ------------------------ |
