# Veille — configuration du projet

> Modèle. Copier vers `docs/watch/README.md` et remplir. Les veilleurs (`*-watch`) et `/watch-all` lisent ce fichier ; le contrat commun est dans `.claude/skills/watch-all/contract.md` (ne pas le recopier ici).

## Général

| Clé | Valeur |
|---|---|
| Dépôt des issues | `<owner>/<repo>` |
| Doc de sévérité | `<CLAUDE.md §x>` ou « échelle par défaut du contrat » |
| Langue des issues | `fr` ou `en` |
| Plafonds (par veilleur / total) | 3 / 6 |
| Labels | `veille` + domaine : `cdn`, `produit`, `prod`, `securite`, `facturation`, `couts`, `files`, `experience`, `donnees`, `emails` + niveaux `<P0..P3>` |

## Veilleurs actifs

Un veilleur absent de ce tableau n'est pas lancé par `/watch-all`.

| Veilleur | Source (MCP, commande) | Délègue à (existant) | Cadence |
|---|---|---|---|
| `cdn-watch` | `<MCP CDN>` + zone `<id>` | `<agent performance>` pour les pages | hebdo |
| `analytics-watch` | `<MCP analytics>` + projet `<id>` | `product-strategist` pour tout GO feature | hebdo |
| `health-watch` | `<digest de logs, MCP erreurs, MCP base>` | `<skill de suivi prod du projet>` | quotidien |
| `jobs-watch` | `<sonde de santé des files>`, clés de heartbeat, liste des tâches planifiées + période | `<watchdog du projet>` | quotidien |
| `experience-watch` | `<canaux de support/contact>`, feedback du tracker d'erreurs, `<MCP analytics>` | `<skill de revue UX>`, `product-strategist` pour une demande de feature | hebdo |
| `data-watch` | requêtes de contrôle en lecture seule (section dédiée ci-dessous) | — | hebdo |
| `email-watch` | `<événements de log d'envoi>`, webhook du fournisseur, `dig` SPF/DKIM/DMARC | `<agent e-mail du projet>` | hebdo |
| `security-watch` | `<gestionnaire de paquets>`, `gh api` alertes, logs agrégés des routes d'auth | `<skill d'audit sécurité>` + cadence | hebdo |
| `billing-watch` | événements de log des jobs de réconciliation, requêtes de contrôle en lecture seule | `<agent comptable / skill audit paiements>` | quotidien |
| `cost-watch` | `<consommation base, stockage, CDN>` | — | mensuel |

Ajouter ici toute extension locale (ex. un skill d'audit auquel on a ajouté un « mode veille ») avec sa cadence.

## Parcours critiques (SLO, `health-watch`)

| Parcours | Mesure de réussite | Objectif 30 j |
|---|---|---|
| `<connexion>` | `<requête ou événement>` | `<99,5 %>` |

## Requêtes de contrôle (`data-watch`, `billing-watch`)

Une requête par contrôle, chacune commençant par `SET TRANSACTION READ ONLY;` et ne rendant que des compteurs. Relues par un humain avant ajout.

## Valeurs d'environnement

Zone CDN, identifiants de projet analytics/erreurs/base, hôte de lecture des logs : les noms, jamais un secret.

## Leçons connues

Une ligne par piège déjà payé (artefact de mesure, faux positif récurrent), pour que le veilleur ne le redécouvre pas.

## Bruit connu

Fichiers : `observability/watch/<veilleur>-noise.txt`.
