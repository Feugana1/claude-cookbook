#!/usr/bin/env bash
# Sourced by scripts/scan-secu.sh — uses helpers: step/pass/fail/warn/skip
# ── 60. Gardes du socle sécurité (socle-securite/outils/gardes.mjs) ─────────
# Une seule source pour les motifs : gardes.mjs (G00–G15, exemples ko/ok testés).
# Avec une base gelée, toute hausse échoue ; sans base, les occurrences s'affichent.
step 60 "Socle guards (CI, Docker, TLS, signatures, shell, unread code)" 1 "Supply chain"

SOCLE_GARDES=""
for c in "${SOCLE_DIR:+$SOCLE_DIR/outils/gardes.mjs}" \
         "${SCRIPT_DIR:-.}/../socle-securite/outils/gardes.mjs" \
         "socle-securite/outils/gardes.mjs"; do
  if [ -n "$c" ] && [ -f "$c" ]; then SOCLE_GARDES="$c"; break; fi
done
SOCLE_BASE="${SOCLE_GARDES_BASE:-docs/security/socle-gardes-base.json}"

if [ -z "$SOCLE_GARDES" ]; then
  skip "socle-securite/ not found (set SOCLE_DIR to enable)"
  return 0 2>/dev/null || true
fi

if [ -f "$SOCLE_BASE" ]; then
  SOCLE_OUT=$(node "$SOCLE_GARDES" --base "$SOCLE_BASE" 2>&1); SOCLE_RC=$?
else
  SOCLE_OUT=$(node "$SOCLE_GARDES" 2>&1); SOCLE_RC=$?
fi

if [ "$SOCLE_RC" -eq 0 ]; then
  pass "$(echo "$SOCLE_OUT" | head -1)"
elif [ "$SOCLE_RC" -eq 1 ] && [ ! -f "$SOCLE_BASE" ]; then
  warn "Guard findings, no frozen base — freeze: node $SOCLE_GARDES --base $SOCLE_BASE --ecrire-base"
  echo "$SOCLE_OUT" | grep '✖' | head -5 | while IFS= read -r line; do echo "  $line"; done
elif [ "$SOCLE_RC" -eq 1 ]; then
  fail "New guard occurrence(s) above $SOCLE_BASE — fix, or exempt: socle-ok:<guard> <reason>"
  echo "$SOCLE_OUT" | grep '✖' | head -5 | while IFS= read -r line; do echo "  $line"; done
else
  # Outil en erreur, rien lu : une garde aveugle échoue.
  fail "Socle guards could not run: $(echo "$SOCLE_OUT" | tail -1)"
fi
