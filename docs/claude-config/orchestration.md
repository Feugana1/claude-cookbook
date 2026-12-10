# Orchestration multi-harnais — schéma, catalogue, règles

> Modèle ≠ infra ≠ harnais ≠ interface. Un seul agent qui code, se relit et se
> valide lui-même n'a aucune valeur de jugement. Ce document décrit comment un
> projet répartit les rôles entre plusieurs harnais (Claude Code, Codex, Gemini,
> Kimi, OpenCode, Copilot…) et plusieurs modèles, de façon **interchangeable**,
> avec un orchestrateur externe et une CI qui tranche.

## 1. Trois couches

> Vue d'ensemble du cookbook (distribution, cycle d'une feature) : [`../architecture.md`](../architecture.md).

```
┌──────────────────────────────────────────────────────────────────┐
│ Couche 1 — Orchestrateur externe (Orca orchestrator)             │
│   runs, tasks + deps, workers (harnais × modèle), gates humain,  │
│   retry, pilotage distant. Choisit QUI fait QUOI selon le        │
│   catalogue (dispo + qualité mesurée).                           │
├──────────────────────────────────────────────────────────────────┤
│ Couche 2 — Dépôt agnostique                                      │
│   AGENTS.md (→ CLAUDE.md), hooks (lock-tests, precommit-check),  │
│   review-diff / ratchets / scan-secu, spec → tests → code.       │
│   Les règles vivent dans le dépôt, pas dans la tête d'un agent.  │
├──────────────────────────────────────────────────────────────────┤
│ Couche 3 — CI juge                                               │
│   Lint, typecheck, suite de tests complète (avec services),      │
│   build, ratchets. Verdict hors de l'agent qui a produit.        │
└──────────────────────────────────────────────────────────────────┘
```

Chaque couche est remplaçable indépendamment : changer de harnais ne touche ni
les règles du dépôt ni la CI ; changer d'orchestrateur ne touche pas les
hooks.

### Ce qui rend les outils interchangeables

1. **Brief agnostique** : la consigne d'une tâche ne suppose aucun harnais
   (pas de « utilise le tool Agent », pas de slash command). Elle pointe vers
   `AGENTS.md` et la spec.
2. **Règles dans le dépôt** : `AGENTS.md` lu par tous les harnais (Claude Code
   via `CLAUDE.md` → `@AGENTS.md`, Codex / OpenCode / Gemini nativement).
   Hooks partagés : le même script `.claude/hooks/*.sh` sert Claude Code et
   Codex (`.codex/hooks.json`, payload identique).
3. **Juge hors de l'agent** : CI + reviewer d'une **autre famille** que le
   builder.
4. **Mesure** : chaque délégation est tracée ; le classement du catalogue
   découle des résultats, pas de la réputation.

## 2. Orchestrateur externe — Orca orchestrator

Orca (`orca orchestration …`) gère runs, tâches, workers et gates. Il pilote
n'importe quel harnais installé (`--agent claude|codex|gemini|kimi|copilot|
antigravity|opencode|…`).

### Vérifier la disponibilité

```bash
orca agent installed                      # harnais présents sur la machine
orca agent models --agent codex           # modèles exposés par un harnais
orca orchestration run-list               # runs existants
```

Un outil absent de `orca agent installed` n'entre pas dans le catalogue, point.
Pas de « on l'ajoutera quand il sera installé » : on le teste d'abord.

### Cycle d'une tâche

```bash
# 1. Run (une fois par chantier)
orca orchestration run-create --title "<chantier>"
orca orchestration run-use <run_id>

# 2. Tâche avec spec et dépendances
orca orchestration task-create --spec-file docs/features/<nom>.md \
  --task-title "Lot 1 — <titre>" [--deps <task_id>] [--parent <task_id>]

# 3. Worker : harnais × modèle × effort choisis via le catalogue (§3)
orca orchestration worker-start --task <task_id> \
  --agent <harnais> [--model <modèle> --effort <low|medium|high>] \
  [--worktree current|new-child|new-top-level] [--timeout-ms <ms>]

# 4. Lire le résultat (transcript, pas le résumé auto-complaisant)
orca orchestration worker-read --dispatch <dispatch_id> --source transcript
orca orchestration worker-list --json

# 5. Gate humaine quand une décision n'appartient pas aux agents
orca orchestration gate-create --task <task_id> \
  --question "Migration irréversible : go ?" --options "go,no-go,plus tard"
orca orchestration gate-list
orca orchestration gate-resolve <gate_id> --answer go
```

Contraintes connues : `--effort` exige `--model` ; OpenCode exige un worktree
existant et un CLI vérifié, sans `--effort`. Le pilotage distant passe par
`--environment` / `--pairing-code`.

### Sans Orca

Même schéma, orchestration à la main depuis le harnais principal :

```bash
claude -p "$(cat brief.md)"               # Claude Code non interactif
codex exec "$(cat brief.md)"              # Codex non interactif
gemini -p "$(cat brief.md)"               # Gemini CLI
```

Le brief reste agnostique ; la revue croisée reste obligatoire ; la trace
s'écrit à la main dans `.claude/metrics/agents.jsonl` (même format que le hook
`agent-metrics`).

## 3. Catalogue par rôle

Le catalogue est **par rôle**, jamais par vendeur. Un rôle a une liste
ordonnée de candidats (harnais × modèle × effort) ; le premier disponible
gagne, sous réserve de la règle de famille (§4). Le projet copie ce tableau
dans `docs/claude-config/harness-catalog.md` et le tient à jour.

| Rôle | Ce qu'il fait | Candidats (ordre) | Critère de choix |
|---|---|---|---|
| **builder** | implémente un lot depuis une spec, ne touche pas `tests/**` | harnais principal du projet, modèle « bon marché suffisant » ; fallback 2 autres harnais | vitesse × respect des règles du dépôt |
| **reviewer** | relit le diff, verdict SHIP / NEEDS CHANGES / REJECT | harnais d'une **autre famille** que le builder, effort haut ; fallback 2e famille | taux de vrais positifs ; jamais la famille du builder |
| **auditor** | audit transverse (sécu, perf, archi) lecture seule | 3e famille si dispo ; sinon reviewer avec autre modèle | couverture, zéro faux P0 |
| **mechanic** | renames, édits mécaniques, formatage | modèle le moins cher qui passe les hooks | coût |
| **arbiter** | tranche entre experts, décide l'archi, parle à l'humain | harnais principal, modèle le plus fort ; une seule instance | jugement ; c'est la session pilote |

Règles de remplissage :

- **Choix par disponibilité et quota** (préférence PO) : le « premier
  disponible » se décide sur les jetons restants, pas sur un vendeur figé.
  Antigravity (`agy`) d'abord tant qu'il a des jetons ; Copilot en début de
  mois (quota mensuel remis à zéro) ; sinon le premier harnais disponible
  (`orca agent installed`, erreur de quota = candidat suivant). La règle de
  famille (§4) prime : si le candidat tombe dans la famille du builder, on
  passe au suivant.
  Organigramme : [`../diagrams/choix-harnais.html`](../diagrams/choix-harnais.html) ; séquence complète du cycle : [`../diagrams/cinematique-feature.html`](../diagrams/cinematique-feature.html).

- Chaque ligne du catalogue projet porte : harnais, modèle, effort, commande
  `worker-start` prête à coller, date du dernier re-classement.
- Un candidat non installé n'apparaît pas. Un candidat installé mais jamais
  mesuré apparaît en **fallback**, pas en tête.
- Le `arbiter` est unique par run : deux arbitres = deux vérités.

## 4. Règle de famille

`builder.family ≠ reviewer.family`. Famille = éditeur du modèle (Anthropic,
OpenAI, Google, Moonshot…), pas le harnais : Claude Code + Copilot sur le même
modèle = même famille.

Pourquoi : un modèle relit avec les mêmes angles morts qu'il a codés. Le
reviewer de l'autre famille est le seul contrôle qui ne partage pas ces biais.
Si une seule famille est installée, la revue croisée est **explicitement
`skipped: une seule famille installée`** dans la PR, jamais silencieuse.

## 5. Brief agnostique (template)

Tout `--spec` / `--spec-file` / prompt non interactif suit ce squelette :

```markdown
# Tâche : <titre>

Rôle : builder | reviewer | auditor | mechanic
Dépôt : <chemin>, branche <nom>. Lire `AGENTS.md` d'abord.
Spec : `docs/features/<nom>.md` §<lot>.

## Attendu
- <livrable 1>
- <livrable 2>

## Interdits
- Ne pas modifier `tests/**` : les tests sont la spec, verrou `.claude/.lock-tests`
  actif. Un test qui semble faux → le dire, ne pas le corriger.
- Ne pas toucher `.env*`.
- Pas de commit : laisser le diff, l'orchestrateur commite après revue.

## Vérification
- Commande(s) à lancer avant de rendre : <lint / typecheck / tests ciblés>
- Rendre : résumé ≤ 10 lignes, fichiers touchés, sortie des commandes.
```

Pour un `reviewer` : remplacer « Attendu » par « Verdict SHIP / NEEDS CHANGES /
REJECT + findings `file:line` rangés P0/P1/Quick wins », interdits = aucune
modification de fichier.

## 6. Spec → tests → code, verrou

1. La spec (`docs/features/<nom>.md`) contient une section **Cas de test**
   (voir `docs/feature-plan-template.md` §3c).
2. L'`arbiter` (ou l'humain) écrit les tests en premier ; ils échouent.
3. `touch .claude/.lock-tests` → le hook `lock-tests` bloque tout `Edit` /
   `Write` sous `tests/**`, `*.spec.*`, `*.test.*`… pour le builder.
4. Le builder code jusqu'au vert. Test réellement faux → il le signale ;
   seul l'humain lève le verrou (`rm .claude/.lock-tests`), corrige, repose.
5. La CI rejoue la suite complète avec ses services : c'est elle qui tranche.

## 7. Mesure et re-classement

Le hook `agent-metrics` (PostToolUse `Agent`) ajoute une ligne JSON par
délégation dans `.claude/metrics/agents.jsonl` (jamais versionné) :

```json
{"ts":"…","harness":"claude-code","subagent_type":"code-reviewer","model":"sonnet","description":"…","duration_ms":12345,"ok":true}
```

Côté Orca, `worker-list --json` et `worker-read --dispatch <id>` donnent la
même information par harnais externe.

Agréger :

```bash
jq -s 'group_by(.subagent_type) | map({agent: .[0].subagent_type, n: length,
  ok: (map(select(.ok)) | length), p50_ms: (map(.duration_ms // 0) | sort | .[length/2|floor])})' \
  .claude/metrics/agents.jsonl
orca orchestration worker-list --json | jq '[.[] | {agent, model, status, duration_ms}]'
```

Re-classer le catalogue à cadence fixe (voir `experts.md`, cadence de review)
sur trois signaux : taux `ok`, verdicts de la revue croisée contredits par la CI
(faux SHIP), temps médian. Un candidat qui produit des faux SHIP descend ; un
fallback qui tient monte. La décision est notée dans
`harness-catalog.md` avec la date.

## 8. Gates humaines

Tout ce qui est irréversible ou hors du mandat des agents passe par
`gate-create` : migration destructive, dépense, publication externe, levée du
verrou tests, choix entre deux architectures contradictoires après un
`/multi-agent debate`. Le worker attend ; l'humain répond depuis Orca (local ou
distant). Pas de gate = pas d'action.

## 9. Hooks partagés Codex

Codex lit `.codex/hooks.json` avec le même payload JSON que Claude Code
(`tool_name`, `tool_input`, `cwd`). Les scripts du dossier `.claude/hooks/`
se réutilisent tels quels :

```json
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "Edit|Write|MultiEdit",
        "hooks": [{ "type": "command", "command": "\"$PWD/.claude/hooks/lock-tests.sh\"", "timeout": 10 }] }
    ]
  }
}
```

`.codex/` reste local (gitignore) tant que l'équipe n'a pas standardisé le
harnais secondaire ; le script, lui, est versionné une seule fois.

## 10. Abandonné (et pourquoi)

- **Broker MCP maison** : Orca orchestrator le fait déjà ; un broker de plus =
  une couche à maintenir sans jugement supplémentaire.
- **Routage par vendeur** (« Claude code, Codex relit ») : figé, casse dès
  qu'un modèle change. Le catalogue est par rôle, le vendeur est une valeur.
- **Reviewer bloquant sur un harnais non mesuré** : un harnais entre en
  fallback, jamais en tête, tant qu'il n'a pas de métriques.
- **Outil non installé dans le catalogue** : non.

## Sources

- `docs/claude-config/experts.md` — niveaux d'agents, cadence de review
- `docs/claude-config/setup.md` — installation hooks, prérequis optionnels
- `docs/feature-plan-template.md` §3c — cas de test obligatoires
- `plugins/core/hooks/lock-tests.sh`, `plugins/core/hooks/agent-metrics.sh`
- Skill `/dispatch` — choisir le worker depuis le catalogue
- Skill `/pre-pr` — revue croisée avant PR
