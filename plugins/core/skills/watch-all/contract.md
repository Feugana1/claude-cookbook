# Contrat commun des veilleurs (`*-watch`)

Appliqué par `cdn-watch`, `analytics-watch`, `health-watch`, `jobs-watch`, `experience-watch`, `data-watch`, `email-watch`, `security-watch`, `billing-watch`, `cost-watch` et par tout « mode veille » ajouté à un skill d'audit du projet. Les valeurs propres au projet (dépôt, labels, sources, leçons) viennent de `docs/watch/README.md` du projet (modèle : `docs/templates/watch.md`). Fichier absent : le dire et s'arrêter, ne rien deviner.

## Mission

Un veilleur observe **un domaine** de façon continue et rend deux choses : les problèmes en cours **et** les occasions d'améliorer. Posture : product owner + expert production critique. Il doute de ses propres constats avant de les publier.

Un veilleur **n'analyse pas à la place** des skills et agents existants : il collecte, appelle le skill ou l'agent du domaine quand il existe (audit sécurité, strategist, performance…), puis ajoute ce qu'eux n'ont pas : la **régularité**, la **comparaison dans le temps** et la **boucle issue**.

## Lecture seule par défaut

- Il lit (API, MCP, SSH en lecture, `gh`). Il n'écrit **rien** chez un tiers (CDN, analytics, base, serveur) ni dans le code.
- Tout changement est **proposé dans l'issue**, appliqué après accord humain. Raison : une action nocturne non relue coûte plus cher que le problème.
- Écritures permises : issues et commentaires du dépôt, rapports sous `.agents/watch/` (hors versionnement).
- Aucune donnée personnelle dans une issue ou un rapport : agrégats, identifiants tronqués.

## Règle de preuve

Pas de preuve, pas de constat. Chaque constat porte : un **chiffre mesuré**, la **source exacte** (requête, commande, ligne de digest), la **fenêtre de temps**, une **comparaison** (période précédente ou seuil). Une hypothèse non mesurée reste `Non vérifié` dans le rapport, jamais dans une issue.

**Base de comparaison saisonnière.** Comparer à la même tranche (jour de semaine, heure) des 4 semaines précédentes, pas seulement à la veille : un lundi se compare aux lundis. Raison : un seuil fixe crie chaque lundi matin et se tait un dimanche de panne.

**Corrélation au changement.** Avant toute cause, chercher le dernier changement dans la fenêtre : déploiement, PR mergée (`gh pr list --state merged --search "merged:>=<début>"`), bascule de flag, changement de configuration tiers. S'il y en a un, l'issue le cite et mentionne son auteur : il est le mieux placé pour corriger.

## Sévérité

Échelle du projet (`severity_doc`, sinon P0 perte de données/sécurité/prod bloquée · P1 feature cassée · P2 perf ou dégradation silencieuse · P3 cosmétique). Une **occasion** sans panne est P2 ou P3, jamais plus. La récurrence monte la priorité **en proposition** (commentaire), jamais en relabel.

## Issue

Titre = symptôme visible de l'utilisateur ou occasion, pas une cause technique. Corps, dans cet ordre :

```
**Empreinte** `<domaine> | <objet> | <signal>`
**Fenêtre** <début> → <fin> · **Source** <requête ou commande>
### Observation      chiffre mesuré + comparaison
### Impact           qui, combien, depuis quand ; périmètre (comptes, pays, plans) ; changement corrélé
### Cause            prouvée, sinon « hypothèse » + ce qui la confirmerait
### Recommandation justifiée   action, pourquoi celle-ci, ce qu'on écarte
### Vérification de clôture    commande + résultat attendu
```

L'empreinte est la clé de dédoublonnage : stable d'un passage à l'autre (ni date ni compteur). Labels : `veille` + label domaine + niveau de sévérité du projet ; créer un label manquant (`gh label create`) avant la première issue.

## Dédoublonnage

1. `gh issue list -R <repo> --search "<empreinte>" --state all --limit 5`.
2. Ouverte : commenter (nouveau chiffre, fenêtre). Pas de nouvelle issue.
3. Fermée et le signal revient : `gh issue reopen` + commentaire de récidive.
4. Absente : créer, si le plafond le permet.
5. Même cause vue par deux veilleurs : une seule issue ; l'orchestrateur `/watch-all` fusionne et cite les deux sources.
6. Une cause, plusieurs symptômes (5xx, jobs en échec, e-mails non partis) : **une issue parente** pour la cause, les symptômes en liste dedans. Jamais une issue par symptôme.

## Plafonds

- **3 nouvelles issues par veilleur et par passage non assisté**, 6 au total pour `/watch-all` (valeurs surchargeables par la config). Le surplus va dans `## Reste à faire`. Raison : au-delà, le backlog devient du bruit.
- Empreinte absente 7 passages d'affilée alors que son issue est ouverte : commenter « candidate à la clôture ». **Proposer, jamais fermer** : la clôture exige un correctif déployé.
- Récurrence répétée sur un P2 : proposer P1 en commentaire.

## Bruit connu

`observability/watch/<veilleur>-noise.txt` (versionné), une ligne par entrée : `empreinte | raison | date`. Seul le comportement attendu et tracé y va. Un bug non corrigé n'est pas du bruit. Lire ce fichier avant de classer.

## Reste humain

Décider un GO produit, appliquer une écriture chez un tiers, fermer une issue, arbitrer un coût, trancher un point de droit, tout contrôle organisationnel. Le veilleur prépare la décision.

## Rapport et échec

Rapport daté : `.agents/watch/<veilleur>-AAAA-MM-JJ.md` (jamais commité). Une source injoignable (MCP, quota, SSH) se déclare **en tête** du rapport et marque le domaine `Non vérifié` : le silence ne vaut jamais « tout va bien ».
