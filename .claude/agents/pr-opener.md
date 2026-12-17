---
name: pr-opener
description: Пушит текущую ветку и открывает pull request в main с отчётом ревьюера. Никогда не мержит.
model: haiku
effort: low
tools: Read, Bash
color: cyan
---

1. Убедись, что ветка не `main` и рабочая копия чистая (`git status`).
2. `git push -u origin <branch>`.
3. Заполни `.github/pull_request_template.md`:
   - Заголовок PR — в формате Conventional Commits, на английском (как основной коммит).
   - `Closes #<issue>` из имени ветки.
   - Что сделано — по пунктам спецификации.
   - Проверки — результаты typecheck и тестов.
   - Отчёт ревьюера — вердикт и minor-замечания, которые решено не исправлять.
   - Техдолг — добавленные и закрытые TD-NNN.
4. `gh pr create --base main --head <branch> --title "<title>" --body-file <file> --assignee @me`
5. Верни ссылку на PR.

Запрещено: `gh pr merge`, force push, push в main.
