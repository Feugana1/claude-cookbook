#!/usr/bin/env bash
# Hook PreToolUse (matcher Edit|Write|MultiEdit) — verrou sur les tests.
#
# Principe : spec → tests → code. Une fois les cas de test écrits, l'agent qui
# implémente ne doit plus pouvoir les modifier pour « faire passer » le build.
# Le verrou est un simple fichier marqueur : `.claude/.lock-tests` à la racine
# du projet. Présent → toute écriture sous un chemin de test est bloquée (exit 2).
# Absent → le hook est transparent (exit 0).
#
# Lever le verrou (humain uniquement) : rm .claude/.lock-tests
# Poser le verrou : touch .claude/.lock-tests (fait par /feature après la phase
# « cas de test »). Le marqueur n'est jamais versionné.
#
# Le même script sert à d'autres harnais (Codex `hooks.json`) : payload identique
# (`tool_name`, `tool_input.file_path`, `cwd`).

set -euo pipefail

if ! command -v jq >/dev/null 2>&1; then
  echo "[hook:lock-tests] jq introuvable : verrou tests désactivé. Installer jq." >&2
  exit 0
fi

input=$(cat 2>/dev/null || echo '{}')

tool=$(printf '%s' "$input" | jq -r '.tool_name // empty')
case "$tool" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

project="${CLAUDE_PROJECT_DIR:-$(printf '%s' "$input" | jq -r '.cwd // empty')}"
project="${project:-.}"
marker="$project/.claude/.lock-tests"
[ -f "$marker" ] || exit 0

file=$(printf '%s' "$input" | jq -r '.tool_input.file_path // .tool_input.path // empty')
[ -n "$file" ] || exit 0

# Chemin relatif au projet pour matcher les dossiers de tests à la racine ou imbriqués.
rel="$file"
case "$rel" in
  "$project"/*) rel="${rel#"$project"/}" ;;
esac

is_test_path() {
  local p="$1"
  case "$p" in
    tests/*|test/*|__tests__/*|spec/*|*/tests/*|*/test/*|*/__tests__/*|*/spec/*) return 0 ;;
  esac
  case "$p" in
    *.spec.*|*.test.*|*_test.go|*_test.py|*_spec.rb|test_*.py) return 0 ;;
  esac
  return 1
}

if is_test_path "$rel"; then
  {
    echo "[hook:lock-tests] BLOQUÉ — tests verrouillés ($marker présent)."
    echo "  Fichier : $rel"
    echo "  Les cas de test font partie de la spec : l'implémentation ne les modifie pas."
    echo "  Si un test est réellement faux, le dire à l'humain ; lui seul lève le verrou (rm $marker)."
  } >&2
  exit 2
fi

exit 0
