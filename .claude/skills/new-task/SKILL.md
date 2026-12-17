---
name: new-task
description: Превратить идею в спецификацию и GitHub Issue через агента planner.
argument-hint: "<описание задачи>"
disable-model-invocation: true
---

Задача от пользователя: $ARGUMENTS

1. Передай задачу агенту `planner`.
2. Если planner вернул вопросы — задай их пользователю и после ответов снова вызови planner.
3. Покажи пользователю ссылку на созданный issue и предложи следующий шаг: `/implement <номер>`.
