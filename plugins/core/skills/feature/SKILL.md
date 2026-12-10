---
name: feature
description: "You MUST use this BEFORE any new feature implementation. Cadrage court + verdict product-strategist + plan d'implémentation + dispatch des experts installés. If verdict NO-GO, no code is written. Triggers on \"ajoute X\", \"on doit avoir X\", \"et si on faisait X\"."
---

# /feature — Nouvelle feature (workflow générique)

<HARD-GATE>
Pas une ligne de code avant : (1) verdict GO du `product-strategist`, (2) spec rédigée dans `docs/features/<nom>.md`, (3) plan d'implémentation validé par le user. Cette gate est non-négociable même si l'utilisateur insiste.
</HARD-GATE>

Aucun plugin externe requis : cadrage et plan se font ici, avec les outils natifs de Claude Code.

## When to invoke

- Avant toute nouvelle feature non triviale (≥ 2 fichiers, ≥ 1 entité)
- Quand le user dit "ajoute X" / "on doit avoir X" / "et si on faisait X"
- En amont du workflow de développement du projet (voir son `CLAUDE.md`)

## When NOT to invoke

- Bugfix (corriger un comportement existant) — action directe
- Refactor pur (pas de changement UX visible) — `/refactor`
- Tâche technique sans impact user (cleanup deps, rename) — action directe

## Anti-Pattern: "Ça ressemble à du déjà-vu, c'est OK"

Tu identifies un pattern existant chez un concurrent tracké dans `docs/competitive-benchmark/` du projet → c'est exactement le signal qu'il FAUT challenger la différenciation, pas un signal de skip. Le `product-strategist` est là pour ça.

## Checklist (TaskCreate obligatoire pour chaque item)

1. **Cadrage** (5 lignes max, avec le user) : problème user, contrainte principale, 2 approches candidates, critère de succès. Pas de code, pas d'architecture. Si le user a déjà écrit une spec, la lire et passer à l'étape 2.
2. **Invoquer subagent `product-strategist`** avec le cadrage — verdict strict GO / REVOIR / NO-GO / BLOCKED-SETUP.
   - `BLOCKED-SETUP` (pas de `PRODUCT.md` ni `docs/vision.md`) : proposer de créer une vision minimale depuis `docs/templates/PRODUCT.md`, puis relancer.
3. Si **GO** → créer `docs/features/<nom>.md` depuis `docs/feature-plan-template.md` enrichi des sorties strategic gate (Problème user, Benchmark, Différenciation, Anti-références, Conditions de GO).
4. Si **REVOIR** → proposer 2-3 reformulations au user, **ne pas coder**, relancer step 2 après reformulation acceptée.
5. Si **NO-GO** → expliquer pourquoi (concurrents + anti-références), **ne pas coder**, proposer alternatives.
6. **Plan d'implémentation** : passer en plan mode natif (`EnterPlanMode`). Le plan = §3 Architecture + §5 Lots du doc feature (files map, ordre des lots, commande de vérification par lot). Le user valide le plan ; le doc feature est la seule copie du plan.
7. **Dispatch experts** selon le scope : si `docs/dispatch-matrix.md` existe dans le projet, la suivre ; sinon lister `.claude/agents/**` et choisir ceux dont la `description` correspond aux paths touchés (architecte, sécurité, données, linters). Architectes et cross-cutting en parallèle, domain en séquentiel. Un expert dit REJECT → corriger le plan, pas contourner.
8. **Cas de test d'abord** : écrire les tests du §3c de la spec (ils échouent), `touch .claude/.lock-tests`, puis lancer les lots ; l'agent implémenteur ne touche plus `tests/**` (hook `lock-tests`). Un test qui semble faux → l'agent le signale, l'humain lève le verrou, corrige, repose.
9. Implémentation lot par lot selon le workflow du `CLAUDE.md` du projet ; §5 du doc feature mis à jour à chaque commit (status + hash). Lot délégué à un autre harnais → `/dispatch builder`.
10. **Closure** : voir `references/closure-checklist.md` (journal de livraison, benchmark concurrent, memory, skill/agent récurrent).

## Process Flow

```dot
digraph feature_flow {
    "Cadrage (5 lignes)" [shape=box];
    "product-strategist (subagent)" [shape=box];
    "Verdict?" [shape=diamond];
    "Créer docs/features/<nom>.md" [shape=box];
    "Plan mode natif" [shape=box];
    "Dispatch experts" [shape=box];
    "Cas de test + verrou" [shape=box];
    "Implementation" [shape=box];
    "Closure" [shape=doublecircle];
    "REVOIR: reformuler + relancer" [shape=box];
    "NO-GO: stop, ne pas coder" [shape=doublecircle];
    "BLOCKED-SETUP: créer PRODUCT.md" [shape=box];

    "Cadrage (5 lignes)" -> "product-strategist (subagent)";
    "product-strategist (subagent)" -> "Verdict?";
    "Verdict?" -> "Créer docs/features/<nom>.md" [label="GO"];
    "Verdict?" -> "REVOIR: reformuler + relancer" [label="REVOIR"];
    "Verdict?" -> "NO-GO: stop, ne pas coder" [label="NO-GO"];
    "Verdict?" -> "BLOCKED-SETUP: créer PRODUCT.md" [label="BLOCKED"];
    "BLOCKED-SETUP: créer PRODUCT.md" -> "product-strategist (subagent)";
    "REVOIR: reformuler + relancer" -> "product-strategist (subagent)";
    "Créer docs/features/<nom>.md" -> "Plan mode natif";
    "Plan mode natif" -> "Dispatch experts";
    "Dispatch experts" -> "Cas de test + verrou";
    "Cas de test + verrou" -> "Implementation";
    "Implementation" -> "Closure";
}
```

## Red Flags

| Pensée | Réalité |
|---|---|
| "C'est juste un petit ajout" | TOUT add-feature passe la gate (y compris la density gate UI du projet, si elle existe). |
| "On a déjà un workflow pour ça" | Vérifie quand même verdict `product-strategist`. |
| "Le user est pressé, on skip strategic gate" | NO. Gate = 5 min, refonte ratée = 5 jours. |
| "C'est un copycat évident, ça vaut le coup" | Exactement le signal qu'il FAUT challenger. Cf anti-pattern ci-dessus. |
| "Le user a déjà décidé, je code" | Si verdict NO-GO, on ne code pas, même si user insiste. C'est la **valeur** du système. |

## Output format (résumé au user)

```
### Feature : <nom>

**Cadrage** : ✅ validé
**Strategic Review** : GO différentiant | REVOIR | NO-GO | BLOCKED-SETUP

[Si GO]
**Différenciation** : <one-liner vs concurrents>
**Doc créée** : `docs/features/<nom>.md` (spec + plan §3/§5)
**Experts dispatchés** : <liste>
**Prochaine étape** : lot 1 selon plan + workflow du projet

[Si REVOIR]
**Reformulations proposées** :
1. <reformulation 1>
...

[Si NO-GO]
**Raison** : <concurrents + anti-références>
**Alternatives** : <suggestions>
**Décision** : on ne code pas. Reformuler et relancer `/feature` si souhaité.
```

## References

- `references/closure-checklist.md` — détails phase 10 closure
- `references/strategic-gate-examples.md` — verdicts product-strategist réels passés (calibration)

## Sources

- `docs/claude-config/experts.md` — catalogue des agents par couche
- `docs/claude-config/setup.md` §3 — règle de routage cookbook vs plugins génériques
- `PRODUCT.md` + `docs/vision.md` — direction produit
- `docs/competitive-benchmark/` — fiches concurrents (si présent)
- `docs/feature-plan-template.md` — template doc feature (§3c cas de test)
- `docs/claude-config/orchestration.md` — verrou tests, dispatch multi-harnais
- `CLAUDE.md` du projet (workflow, discipline agentic)
