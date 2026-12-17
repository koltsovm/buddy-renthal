---
name: implement
description: Создать ветку под GitHub Issue и реализовать его агентом coder.
argument-hint: "<номер issue>"
disable-model-invocation: true
---

Issue: #$ARGUMENTS

1. Проверь, что рабочая копия чистая. Если нет — остановись и спроси пользователя.
2. `git switch main && git pull --ff-only`.
3. Прочитай issue (`gh issue view $ARGUMENTS`). Тип ветки возьми из заголовка (feat, fix, chore, docs, refactor, test).
   Создай ветку `<type>/$ARGUMENTS-<short-kebab-slug>`, например `feat/12-booking-form`.
4. Передай агенту `coder` номер issue и полную спецификацию.
5. Если coder вернул вопросы — задай их пользователю, не отвечай за него.
6. Сообщи итог и предложи `/ship`.

Если код пишется в Codex: шаги 1–3 выполни здесь, а Codex дай промпт «Реализуй issue #<N> по AGENTS.md, не коммить». Потом — `/ship`.
