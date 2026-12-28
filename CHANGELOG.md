# Changelog

## Unreleased

### Added
- `plugins/core/socle-securite/` (v1.1.0) : catalogue de 202 contrôles en 22 domaines (`catalogue.json`), vérifieur de profil (`outils/verifier.mjs`), gardes à cliquet G00–G15 sans dépendance (`outils/gardes.mjs`, exemples ko/ok testés, exemption `socle-ok:<garde> <raison>`), modèles (profil, plan de traitement, CI).
- scan-secu step 60 : lance `gardes.mjs` contre la base gelée du projet ; hausse = FAIL, outil en erreur = FAIL, sans base = WARN, socle absent = SKIP explicite. Cas de test dans `scripts/test-scan-secu-steps.sh`.
- Veille proactive : agents `cdn-watch`, `analytics-watch`, `health-watch`, `jobs-watch`, `experience-watch`, `data-watch`, `email-watch`, `security-watch`, `billing-watch`, `cost-watch` et skill `/watch-all` (orchestration parallèle, plafond global, dédoublonnage inter-domaines). Contrat commun `plugins/core/skills/watch-all/contract.md` (preuve, lecture seule, format d'issue, empreinte) ; modèle de configuration projet `docs/templates/watch.md`. Les veilleurs délèguent aux experts existants.
- `docs/architecture.md` : schémas mermaid (distribution marketplace → core / packs → projet, plugin vs bootstrap ; trois couches ; cycle d'une feature avec hooks, revue croisée, CI). Lié depuis README, AGENTS, setup et orchestration.
- `docs/claude-config/orchestration.md` : choix de candidat par disponibilité/quota (Antigravity d'abord avec jetons, Copilot en début de mois, sinon premier disponible ; famille ≠ builder prime).
- `docs/diagrams/` : cinématique de l'orchestration en HTML/SVG autonome (séquence du cycle feature avec fragment alt « famille ≠ builder » ; organigramme du choix de harnais). Style par défaut du skill diagram-design, restylable sur demande.

### Fixed
- `docs/templates/AGENTS.md` : plus de nombre d'agents en dur (renvoi à `scripts/inventory.sh`).
- `AGENTS.md` : règle « pas de CHANGELOG » contredisait le dépôt ; chemin de la version corrigé (`plugins/core/.claude-plugin/plugin.json`).
- `README.md` : mention obsolète des « commands », arbre de structure mal imbriqué, skill `/dispatch` absent de la liste.

## 0.3.0 — 2026-12-10

### Added
- Hook `lock-tests` (PreToolUse Edit|Write|MultiEdit) : avec le marqueur `.claude/.lock-tests`, toute édition d'un fichier de test est bloquée — les tests sont la spec, l'humain seul lève le verrou. Tests `scripts/test-lock-tests-hook.sh` + étape CI.
- Hook `agent-metrics` (PostToolUse Agent) : une ligne JSON par délégation dans `.claude/metrics/agents.jsonl` (non versionné) pour re-classer le catalogue d'outils sur du mesuré.
- `docs/claude-config/orchestration.md` : schéma trois couches (orchestrateur externe Orca, dépôt agnostique, CI juge), catalogue d'outils par rôle selon disponibilité, règle « famille du reviewer ≠ famille du builder », brief agnostique.
- Skill `/dispatch <rôle> <tâche>` : choisit l'outil disponible pour le rôle et propose la commande `orca orchestration worker-start` (fallback CLI du harnais).
- Template feature : section « 3c. Cas de test (obligatoire) », tests avant lots.
- Prod-readiness : capability `ci_runs_test_suite` (une CI qui n'exécute pas la suite n'est pas un juge).

### Changed
- `hooks.json` du plugin et `docs/templates/settings.json` enregistrent `lock-tests` et `agent-metrics`.
- `/pre-pr` : étape 6 « Revue croisée (famille ≠ builder) » avec verdict ou skip explicite.
- `/feature` : étape « cas de test d'abord + verrou » entre le dispatch des experts et l'implémentation.
- `experts.md` (niveau N4 orchestrateur), `setup.md`, `AGENTS.md`, `README.md`, templates `CLAUDE.md` / `AGENTS.md` alignés.

## 0.2.1 — 2026-11-26

### Fixed
- scan-secu step 8 (SSRF) : ne ignore plus les lignes contenant `test`/`comment` dans le chemin ; seuls les commentaires de code et `.test.`/`.spec.` sont exclus. Fallbacks `env.get(`/`process.env` et marqueur `canonical-skip:ssrf` tolérés.
- scan-secu step 31 (webhooks) et step 9 (Trivy) : `grep -c ... || echo "0"` produisait `"0\n0"` et masquait la détection.

### Added
- `scripts/test-scan-secu-steps.sh` : tests à fixtures pour ~25 steps (core, adonisjs, expo).
- `scripts/test-precommit-hook.sh` : 9 cas pour le hook precommit (typecheck, ratchet, commandes ignorées).
- CI : shellcheck `--severity=warning`, markdownlint, test du hook precommit.

### Changed
- `.markdownlint.json` assoupli (règles purement stylistiques désactivées) ; titres MD001/MD058 corrigés.

## 0.2.0
- Packs core, adonisjs, expo ; bootstrap-claude.sh ; sous-agents Sonnet par défaut.
