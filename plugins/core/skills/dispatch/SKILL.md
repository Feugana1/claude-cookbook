---
name: dispatch
description: Déléguer une tâche (build, revue, audit, mécanique) à un autre harnais × modèle choisi dans le catalogue par rôle (`docs/claude-config/harness-catalog.md`), via Orca orchestrator ou en mode non interactif. Use when user says "dispatche sur codex/gemini/kimi", "fais relire par une autre famille", "/dispatch <rôle> <tâche>".
---

# /dispatch — Déléguer une tâche à un autre harnais

Choisit **qui** fait la tâche (harnais × modèle × effort) depuis le catalogue par rôle du projet, construit un brief agnostique, lance le worker, lit le transcript et trace la délégation. Jamais de choix par réputation : disponibilité mesurée + règle de famille.

Schéma complet : `docs/claude-config/orchestration.md`.

## When to invoke

- Revue croisée d'un diff par une **autre famille** de modèle que celle qui a codé
- Audit transverse (sécu, perf, archi) en lecture seule par un troisième regard
- Lot d'implémentation avec spec, à confier à un builder pendant que la session pilote garde le raisonnement
- Édits mécaniques (renames, formatage) sur le modèle le moins cher qui passe les hooks
- Le user tape `/dispatch <rôle> <tâche>` ou « dispatche <tâche> sur <harnais> »

## When NOT to invoke

- Tâche triviale d'un fichier — action directe
- Expert du dépôt suffisant (`code-reviewer`, `analyzer`…) et pas besoin d'une autre famille — `Agent` tool natif
- Décision d'architecture ou arbitrage — c'est le rôle `arbiter`, c'est la session pilote, on ne le délègue pas
- Harnais demandé absent de `orca agent installed` — refuser, proposer le fallback du catalogue

## Catalogue et disponibilité

Le catalogue est **découvert**, pas codé en dur :

1. Lire `docs/claude-config/harness-catalog.md` du projet. Absent → tableau générique de `docs/claude-config/orchestration.md` §3.
2. Vérifier la disponibilité réelle :

```bash
orca agent installed                        # harnais présents
orca agent models --agent <harnais>         # modèles exposés
orca orchestration run-current              # run actif (sinon run-create / run-use)
```

3. Pour le rôle demandé, prendre le **premier candidat installé**. Candidat installé mais jamais mesuré → fallback, pas tête de liste.

## Règle de famille

`builder.family ≠ reviewer.family`. Famille = éditeur du modèle, pas le harnais. Avant tout dispatch `reviewer` ou `auditor`, identifier la famille qui a produit le diff (session courante, `git log` du lot, ou `.claude/metrics/agents.jsonl`) et exclure cette famille. Une seule famille installée → `skipped: une seule famille installée`, dit explicitement dans le rapport, jamais silencieux.

## Méthode

### 1. Qualifier

- **Rôle** : `builder` | `reviewer` | `auditor` | `mechanic` (jamais `arbiter`)
- **Entrée** : spec `docs/features/<nom>.md` §<lot>, ou diff (`git diff <base>...HEAD`), ou liste de fichiers
- **Interdits** selon le rôle : builder = `tests/**` (verrou `.claude/.lock-tests`), `.env*`, pas de commit ; reviewer / auditor = aucune modification de fichier

### 2. Choisir le worker

Depuis le catalogue (étape « Catalogue et disponibilité »), sous réserve de la règle de famille. Noter harnais, modèle, effort. `--effort` exige `--model`. OpenCode exige un worktree existant et pas d'`--effort`.

### 3. Rédiger le brief agnostique

Squelette de `docs/claude-config/orchestration.md` §5 : Rôle, Dépôt (« lire `AGENTS.md` d'abord »), Spec ou diff, Attendu, Interdits, Vérification (commandes à lancer, format du rendu). Aucune référence à un tool ou slash command d'un harnais précis. Écrire le brief dans un fichier (`docs/features/<nom>.md` si lot, sinon fichier temporaire hors dépôt) pour le passer en `--spec-file`.

### 4. Lancer

```bash
# Tâche déjà créée dans le run (lot d'une spec)
orca orchestration worker-start --task <task_id> \
  --agent <harnais> --model <modèle> --effort <low|medium|high> \
  [--worktree current|new-child] [--timeout-ms <ms>]

# Tâche ad hoc (revue d'un diff, audit)
orca orchestration worker-start --spec-file <brief.md> \
  --agent <harnais> --model <modèle> --effort high --worktree current
```

Proposer la commande au user avant de la lancer si elle crée un worktree, dépasse le périmètre courant ou coûte (modèle le plus fort, effort haut sur gros diff).

### 5. Lire le résultat

```bash
orca orchestration worker-read --dispatch <dispatch_id> --source transcript
orca orchestration worker-list --json
```

Lire le **transcript**, pas le résumé auto-complaisant du worker. Reviewer : vérifier que chaque finding a un `file:line` réel (ouvrir 2-3 au hasard). Builder : lancer soi-même la commande de vérification annoncée dans le brief, ne pas croire le « tests verts » déclaré.

### 6. Tracer

Si le dispatch n'est pas passé par le `Agent` tool (donc pas par le hook `agent-metrics`), ajouter une ligne à `.claude/metrics/agents.jsonl` au même format (`ts`, `harness`, `subagent_type` = rôle, `model`, `description`, `duration_ms`, `ok`). C'est cette trace qui re-classe le catalogue.

## Sans Orca

Même méthode, lancement à la main depuis le harnais installé :

```bash
claude -p "$(cat brief.md)"
codex exec "$(cat brief.md)"
gemini -p "$(cat brief.md)"
```

Pas d'orchestrateur = pas de gate ni de retry : réserver aux revues et audits, pas aux lots longs.

## Format de sortie

```
### Dispatch — <rôle> : <tâche>

**Worker** : <harnais> × <modèle> × <effort>  (catalogue : <tête | fallback n>, famille : <éditeur>)
**Famille builder** : <éditeur> → règle respectée | skipped: <raison>
**Brief** : <chemin>
**Commande** : `orca orchestration worker-start …`
**Dispatch** : <dispatch_id> — <durée>

**Résultat** (transcript) :
- <verdict ou livrable, ≤ 5 bullets, findings `file:line`>

**Vérifié par la session pilote** : <commande lancée + sortie en 1 ligne>
**Trace** : `.claude/metrics/agents.jsonl` +1
```

## Anti-patterns refusés

- ❌ **Outil non installé** dans la commande — `orca agent installed` fait foi, pas la doc
- ❌ **Même famille builder + reviewer** — la revue devient un miroir ; `skipped` explicite plutôt qu'un faux SHIP
- ❌ **Brief spécifique à un harnais** (« utilise le tool Agent », slash command) — casse l'interchangeabilité
- ❌ **Catalogue par vendeur** (« Codex relit, Claude code ») — le catalogue est par rôle, le vendeur est une valeur
- ❌ **Croire le résumé du worker** — transcript + vérification locale, toujours
- ❌ **Déléguer l'arbitrage** — deux arbitres = deux vérités
- ❌ **Dispatch sans trace** — un dispatch non mesuré ne re-classe rien

## Format d'invocation user

```bash
/dispatch reviewer <diff ou base>            # revue croisée, autre famille
/dispatch auditor <path ou thème>            # audit lecture seule
/dispatch builder docs/features/<nom>.md §<lot>
/dispatch mechanic "<consigne mécanique>"
/dispatch <rôle> <tâche> --agent <harnais>   # forcer un harnais (doit être installé)
```

## Sources

- `docs/claude-config/orchestration.md` — trois couches, catalogue par rôle, règle de famille, brief, mesure
- `docs/claude-config/harness-catalog.md` du projet — candidats mesurés par rôle
- `docs/claude-config/experts.md` — niveaux d'agents, cadence de re-classement
- `plugins/core/hooks/lock-tests.sh`, `plugins/core/hooks/agent-metrics.sh`
- Skill `/pre-pr` — revue croisée obligatoire avant PR
