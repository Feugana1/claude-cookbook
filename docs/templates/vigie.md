# Vigie — configuration du projet

> Modèle. Copier vers `docs/vigie/README.md` et remplir. Les veilleurs (`vigie-*`) et `/vigie-360` lisent ce fichier ; le contrat commun est dans `.claude/skills/vigie-360/contract.md` (ne pas le recopier ici).

## Général

| Clé | Valeur |
|---|---|
| Dépôt des issues | `<owner>/<repo>` |
| Doc de sévérité | `<CLAUDE.md §x>` ou « échelle par défaut du contrat » |
| Langue des issues | `fr` ou `en` |
| Plafonds (par veilleur / total) | 3 / 6 |
| Labels | `vigie` + domaine : `edge`, `produit`, `prod`, `couts` + niveaux `<P0..P3>` |

## Veilleurs actifs

Un veilleur absent de ce tableau n'est pas lancé par `/vigie-360`.

| Veilleur | Source (MCP, commande) | Délègue à (existant) | Cadence |
|---|---|---|---|
| `vigie-edge` | `<MCP CDN>` + zone `<id>` | `<agent performance>` pour les pages | hebdo |
| `vigie-product` | `<MCP analytics>` + projet `<id>` | `product-strategist` pour tout GO feature | hebdo |
| `vigie-runtime` | `<digest de logs, MCP erreurs, MCP base>` | `<skill de suivi prod du projet>` | quotidien |
| `vigie-couts` | `<consommation base, stockage, CDN>` | — | mensuel |

Ajouter ici toute extension locale (ex. un skill d'audit auquel on a ajouté un « mode vigie ») avec sa cadence.

## Valeurs d'environnement

Zone CDN, identifiants de projet analytics/erreurs/base, hôte de lecture des logs : les noms, jamais un secret.

## Leçons connues

Une ligne par piège déjà payé (artefact de mesure, faux positif récurrent), pour que le veilleur ne le redécouvre pas.

## Bruit connu

Fichiers : `observability/vigie/<veilleur>-noise.txt`.
