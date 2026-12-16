#!/usr/bin/env bash
# Guarda cada prompt enviado a Claude Code en ia/prompts/registro-automatico.md
# (hook UserPromptSubmit). Registro literal y con hora, para la carpeta ia/ de la prueba.
set -euo pipefail
ROOT="${CLAUDE_PROJECT_DIR:-$(pwd)}"
LOG="$ROOT/ia/prompts/registro-automatico.md"
INPUT="$(cat)"
PROMPT="$(printf '%s' "$INPUT" | jq -r '.prompt // empty')"
SESSION="$(printf '%s' "$INPUT" | jq -r '.session_id // "?"' | cut -c1-8)"
[ -z "$PROMPT" ] && exit 0
# Sesiones excluidas (p. ej. la conversación de planificación previa): un prefijo de session_id por línea.
IGNORE="$ROOT/.claude/hooks/prompt-log-ignore"
if [ -f "$IGNORE" ] && grep -qxF "$SESSION" "$IGNORE"; then exit 0; fi
if [ ! -f "$LOG" ]; then
  printf '# Registro automático de prompts\n\nGenerado por el hook `.claude/hooks/log-prompt.sh` (UserPromptSubmit). Texto literal de cada prompt enviado a Claude Code en este proyecto.\n' > "$LOG"
fi
{
  printf '\n---\n\n### %s · sesión `%s`\n\n````text\n%s\n````\n' "$(date '+%Y-%m-%d %H:%M:%S %Z')" "$SESSION" "$PROMPT"
} >> "$LOG"
