#!/usr/bin/env bash
# Hook PostToolUse (matcher Agent) — mesure des subagents.
#
# Chaque délégation à un subagent ajoute une ligne JSON dans
# `.claude/metrics/agents.jsonl` (à la racine du projet, jamais versionné).
# Champs : ts, harness, subagent_type, model, description, duration_ms (si
# fourni par le harnais), ok (true si pas d'erreur remontée).
#
# Usage : alimente le re-classement du catalogue d'outils
# (`docs/claude-config/orchestration.md`) — on juge un agent sur ce qu'il a
# produit, pas sur sa réputation. Agréger : `jq -s 'group_by(.subagent_type)'`.
#
# Ce hook ne bloque jamais : toute erreur → exit 0 silencieux.

set -uo pipefail

command -v jq >/dev/null 2>&1 || exit 0

input=$(cat 2>/dev/null || echo '{}')
[ "$(printf '%s' "$input" | jq -r '.tool_name // empty')" = "Agent" ] || exit 0

project="${CLAUDE_PROJECT_DIR:-$(printf '%s' "$input" | jq -r '.cwd // empty')}"
project="${project:-.}"
dir="$project/.claude/metrics"
mkdir -p "$dir" 2>/dev/null || exit 0

printf '%s' "$input" | jq -c --arg ts "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '{
  ts: $ts,
  harness: "claude-code",
  subagent_type: (.tool_input.subagent_type // "general-purpose"),
  model: (.tool_input.model // null),
  description: (.tool_input.description // null),
  duration_ms: (.tool_response.duration_ms // .tool_response.durationMs // null),
  ok: ((.tool_response.is_error // .tool_response.isError // false) | not)
}' >> "$dir/agents.jsonl" 2>/dev/null || true

exit 0
