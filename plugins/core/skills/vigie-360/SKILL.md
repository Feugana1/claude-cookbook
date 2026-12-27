---
name: vigie-360
description: Orchestrates the proactive watchers (vigie-edge, vigie-product, vigie-runtime, vigie-couts) in parallel, merges their findings, deduplicates issues across domains and enforces the global cap. Use on "/vigie-360", "passe la vigie", "veille complète", or from a scheduler. Reads the project config docs/vigie/README.md; analysis itself is delegated to existing skills and agents.
---

# /vigie-360 — veille proactive

Un passage = chaque veilleur actif observe son domaine, compare à la période précédente et ouvre ou met à jour des issues. Le skill ne fait aucune analyse : il lance, fusionne, plafonne.

Contrat commun (preuve, lecture seule, issue, dédoublonnage, plafonds) : [contract.md](contract.md). Valeurs du projet : `docs/vigie/README.md` (modèle : `docs/templates/vigie.md`).

## Étapes

1. **Config.** Lire `docs/vigie/README.md`. Absente : le dire, proposer de copier le modèle, s'arrêter. Raison : sans dépôt d'issues ni labels, un veilleur écrirait au mauvais endroit.
2. **Sélection.** Lancer les veilleurs du tableau « Veilleurs actifs » dont la cadence est échue, ou ceux demandés en argument (`/vigie-360 edge runtime`). Un veilleur hors tableau n'est jamais lancé.
3. **Parallèle.** Un sous-agent par veilleur, dans un seul message. Chacun reçoit : son nom, la date, le chemin de la config. Raison : les sources sont indépendantes, le temps d'attente se partage.
4. **Fusion.** Ramener les blocs de sortie. Deux issues de domaines différents qui décrivent la même cause (ex. 5xx edge et erreur runtime au même chemin) : garder la plus ancienne, commenter l'autre dessus, ne pas en ouvrir une seconde.
5. **Plafond global.** Au plus 6 nouvelles issues par passage (valeur de la config sinon). Au-delà : garder les plus sévères, lister les autres dans « Reste à faire ». Raison : une vigie qui noie le backlog est désactivée par l'équipe.
6. **Échec de source.** Un veilleur qui n'a pu lire sa source apparaît en tête de rapport comme échec, jamais comme « RAS ».

## Sortie attendue

Rapport `.agents/vigie/360-AAAA-MM-JJ.md` (jamais commité), et message :

```
VIGIE 360 <date>
Lancés    : <veilleurs> (ignorés : <hors cadence>)
P0 / P1   : <issues, une ligne chacune>
Nouvelles : <n> / plafond <N>
Mises à jour : <issues commentées>
Échecs de source : <liste ou aucun>
## Reste à faire
<décisions humaines : accès manquant, issue à clore, réglage à appliquer>
```

## Ne fait pas

- Corriger, déployer, clore une issue : un veilleur propose, un humain tranche.
- Remplacer un skill d'audit existant : si le projet en a un pour le domaine, le veilleur le suit.
