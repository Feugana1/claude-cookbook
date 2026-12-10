#!/usr/bin/env bash
# Tests du hook lock-tests.sh : marqueur présent + chemin de test → exit 2 ;
# tout le reste → exit 0 (transparent).

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOOK="$ROOT/plugins/core/hooks/lock-tests.sh"
FAILED=0

mkproj() {
  # $1 = 1 pour poser le marqueur
  local d
  d=$(mktemp -d)
  mkdir -p "$d/.claude"
  [ "${1:-0}" = "1" ] && touch "$d/.claude/.lock-tests"
  echo "$d"
}

run_case() {
  local label="$1" expected="$2" proj="$3" tool="$4" file="$5" got
  jq -n --arg t "$tool" --arg f "$file" --arg d "$proj" \
    '{tool_name:$t,tool_input:{file_path:$f},cwd:$d}' \
    | CLAUDE_PROJECT_DIR="$proj" bash "$HOOK" >/dev/null 2>&1
  got=$?
  if [ "$got" = "$expected" ]; then
    echo "  ok   $label → exit $expected"
  else
    echo "  FAIL $label : attendu $expected, obtenu $got"
    FAILED=$((FAILED + 1))
  fi
  rm -rf "$proj"
}

command -v jq >/dev/null || { echo "jq requis"; exit 1; }

echo "lock-tests hook"
p=$(mkproj 1); run_case "marqueur + tests/unit/x.spec.ts (Edit)"        2 "$p" Edit  "$p/tests/unit/x.spec.ts"
p=$(mkproj 1); run_case "marqueur + tests/functional/y.spec.ts (Write)" 2 "$p" Write "$p/tests/functional/y.spec.ts"
p=$(mkproj 1); run_case "marqueur + src/foo.test.js (suffixe)"          2 "$p" Edit  "$p/src/foo.test.js"
p=$(mkproj 1); run_case "marqueur + app/__tests__/z.ts (imbriqué)"      2 "$p" Edit  "$p/app/__tests__/z.ts"
p=$(mkproj 1); run_case "marqueur + chemin relatif tests/a.spec.ts"     2 "$p" Edit  "tests/a.spec.ts"
p=$(mkproj 1); run_case "marqueur + app/services/foo.ts (code)"         0 "$p" Edit  "$p/app/services/foo.ts"
p=$(mkproj 1); run_case "marqueur + docs/testing.md (pas un test)"      0 "$p" Write "$p/docs/testing.md"
p=$(mkproj 1); run_case "marqueur + tool Bash"                          0 "$p" Bash  "$p/tests/unit/x.spec.ts"
p=$(mkproj 0); run_case "sans marqueur + tests/unit/x.spec.ts"          0 "$p" Edit  "$p/tests/unit/x.spec.ts"

# Payload vide / non-JSON → transparent
got=$(printf '' | bash "$HOOK" >/dev/null 2>&1; echo $?)
if [ "$got" = "0" ]; then echo "  ok   payload vide → exit 0"; else echo "  FAIL payload vide : obtenu $got"; FAILED=$((FAILED + 1)); fi

if [ "$FAILED" -gt 0 ]; then
  echo "$FAILED cas en échec"
  exit 1
fi
echo "tous les cas passent"
