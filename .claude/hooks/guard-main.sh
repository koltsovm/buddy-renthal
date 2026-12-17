#!/bin/bash
# Для всех сессий: запрещает коммит и пуш, пока текущая ветка — main.
input=$(cat)
if command -v jq >/dev/null 2>&1; then
  cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // ""')
else
  cmd=$input
fi
printf '%s' "$cmd" | grep -Eq 'git[[:space:]]+(commit|push)([[:space:]]|$)' || exit 0
branch=$(git -C "${CLAUDE_PROJECT_DIR:-.}" branch --show-current 2>/dev/null)
if [ "$branch" = "main" ] || printf '%s' "$cmd" | grep -Eq 'push.*[[:space:]](origin[[:space:]]+)?main([[:space:]]|$)'; then
  echo "Коммиты и пуш в main запрещены. Создай ветку: /implement <issue>." >&2
  exit 2
fi
exit 0
