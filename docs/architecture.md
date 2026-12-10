# Architecture du cookbook

Vue d'ensemble : d'où vient chaque fichier, où il atterrit dans un projet, et
ce qui se passe à l'exécution. Comptes à jour : `bash scripts/inventory.sh`
(jamais de chiffre écrit ici).

## 1. Distribution : du dépôt au projet

```mermaid
flowchart LR
    subgraph COOK[claude-cookbook]
        MKT[".claude-plugin/marketplace.json"]
        CORE["plugins/core<br/>agents · skills · hooks · scripts<br/>scan-secu + scan-secu.d · retired.txt"]
        PACK["plugins/&lt;stack&gt;<br/>agents · skills · hooks · scripts<br/>pack.conf (REPLACES)"]
        DOCS["docs/<br/>lessons · anti-patterns · templates"]
        BOOT[bootstrap-claude.sh]
        MKT --> CORE
        MKT --> PACK
    end

    subgraph PROJ[Projet cible]
        direction TB
        AG[".claude/agents/roles + stacks/&lt;stack&gt;"]
        SK[".claude/skills"]
        HK[".claude/hooks"]
        SC["scripts/ · scan-secu.sh"]
        OWN["CLAUDE.md · AGENTS.md<br/>settings.json · lessons · anti-patterns<br/>(propriété du projet)"]
        MAN[".claude/.cookbook-manifest<br/>.cookbook-ignore · .cookbook-backup/"]
    end

    CORE -- "Voie A : /plugin install" --> PROJ
    PACK -- "Voie A : /plugin install" --> PROJ
    CORE -- "Voie B : --stack=none" --> BOOT
    PACK -- "Voie B : --stack=&lt;stack&gt;" --> BOOT
    DOCS --> BOOT
    BOOT -- "copie + empreintes" --> PROJ
```

| | Voie A — plugin | Voie B — bootstrap |
| --- | --- | --- |
| Source | marketplace | dossier cloné |
| Agents | core + pack, **tous** installés (un rôle core et son durcissement coexistent) | core + pack **exclusifs** (`REPLACES` retire le rôle remplacé) |
| Mise à jour | `/plugin update` | `--update` : un fichier adapté par le projet est conservé et signalé |
| Retraits | gérés par le plugin | `plugins/core/retired.txt` consommé, sauvegarde dans `.cookbook-backup/` |
| Règles `permissions` | non livrées (limite des plugins) : voir [`setup.md`](claude-config/setup.md) | `settings.json` posé une fois, jamais écrasé |

Le core ne mentionne aucune stack. Ajouter une stack = un dossier
`plugins/<stack>/` avec son `pack.conf` et une entrée marketplace.

## 2. Exécution : trois couches

```mermaid
flowchart TB
    subgraph L1[Couche 1 — Orchestrateur externe : Orca]
        ORC["runs · tâches + dépendances · workers (harnais × modèle) · gates humain"]
        CAT["catalogue d'outils par rôle<br/>(disponibilité + qualité mesurée)"]
        ORC --- CAT
    end

    subgraph L2[Couche 2 — Dépôt agnostique]
        RULES["AGENTS.md → CLAUDE.md<br/>règles lues par tous les harnais"]
        HOOKS["hooks partagés<br/>precommit-check · lock-tests · agent-metrics"]
        TOOLS["scan-secu · ratchets · review-diff"]
        FLOW["spec → tests → code"]
    end

    subgraph L3[Couche 3 — CI juge]
        CI["lint · typecheck · suite complète · build · ratchets"]
    end

    L1 -- "brief agnostique" --> L2
    L2 -- "diff + tests" --> L3
    L3 -- "verdict" --> L1
```

Chaque couche se remplace seule : changer de harnais ne touche ni les règles du
dépôt ni la CI ; changer d'orchestrateur ne touche pas les hooks. Détail,
catalogue d'outils et brief : [`orchestration.md`](claude-config/orchestration.md).

## 3. Cycle d'une feature

Version HTML autonome (SVG, style par défaut) : [`diagrams/cinematique-feature.html`](diagrams/cinematique-feature.html).

```mermaid
sequenceDiagram
    actor H as Humain
    participant B as Builder (famille A)
    participant K as Hooks
    participant R as Reviewer (famille B ≠ A)
    participant CI as CI

    H->>B: /feature
    B->>B: product-strategist : GO / REVOIR / NO-GO
    B->>B: spec + cas de test
    H->>K: pose .claude/.lock-tests
    Note over B,K: lock-tests bloque Edit/Write/MultiEdit sur les fichiers de test
    B->>B: implémente jusqu'au vert
    B->>K: Agent (délégation)
    K-->>K: agent-metrics → .claude/metrics/agents.jsonl
    B->>K: git commit (Bash)
    K-->>B: precommit-check suggère reviewer / code-reviewer
    B->>R: /pre-pr (revue croisée) ou /dispatch reviewer
    R-->>B: SHIP / NEEDS CHANGES / REJECT
    B->>CI: push + PR
    CI-->>H: juge : tests, build, ratchets
```

Notes :

- **Famille du reviewer ≠ famille du builder.** Une seule famille disponible :
  la revue est `skipped: <raison>`, jamais silencieuse.
- **Le verrou est un garde-fou, pas une barrière.** Il couvre `Edit`, `Write` et
  `MultiEdit` ; un `sed -i` ou une redirection via Bash le contourne. La CI reste
  le juge.
- **Mesure** : `agents.jsonl` n'est pas versionné ; il sert à re-classer le
  catalogue, pas à décorer.

## 4. Où chercher

| Besoin | Fichier |
| --- | --- |
| Installer, mettre à jour, vérifier | [`setup.md`](claude-config/setup.md) |
| Qui fait quoi (agents par couche) | [`experts.md`](claude-config/experts.md) |
| Répartir sur plusieurs harnais | [`orchestration.md`](claude-config/orchestration.md) |
| Comptes (agents, skills, steps) | `bash scripts/inventory.sh` |
| Fichiers retirés | `plugins/core/retired.txt` |
| Historique | [`CHANGELOG.md`](../CHANGELOG.md) |
