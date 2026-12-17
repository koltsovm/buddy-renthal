#!/bin/bash
# Для агентов planner, coder, reviewer: запрещает команды, меняющие историю git.
input=$(cat)
if command -v jq >/dev/null 2>&1; then
  cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // ""')
else
  cmd=$input
fi
if printf '%s' "$cmd" | grep -Eq 'git[[:space:]]+(commit|push|reset|rebase|merge|cherry-pick|switch|checkout|stash|tag)([[:space:]]|$)|gh[[:space:]]+pr[[:space:]]+(create|merge)'; then
  echo "Этому агенту запрещено менять историю git: коммит делает committer, PR открывает pr-opener." >&2
  exit 2
fi
exit 0
