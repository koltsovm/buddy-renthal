# README for vehicles-rental project

# Братский прокат - Совместное владение техникой

## Описание

Веб-приложение для организации совместного использования редко эксплуатируемой техники (мотобайки, лодки, квадроциклы, снегоходы) внутри закрытой группы собственников.

## Структура проекта

```
client/         # React + Vite приложение
api/            # Vercel Serverless Functions
api/auth/       # Аутентификация
api/groups/     # Группы собственников
api/equipment/  # Каталог техники
api/bookings/   # Бронирования
api/expenses/   # Расходы

supabase/       # Миграции и seed SQL
supabase/migrations/
supabase/seed.sql

tests/          # E2E тесты
tests/e2e/
```

## Быстрый старт

### Установка зависимостей

```bash
npm install
```

### Запуск в режиме разработки

```bash
npm run dev
```

### Сборка для production

```bash
npm run build
```

### Проверка кода

```bash
npm run lint          # ESLint (client и api, один конфиг eslint.config.mjs)
npm run format:check  # Prettier; исправить: npm run format
npm run typecheck
```

### Запуск тестов

```bash
npm test          # Юнит-тесты и тесты компонентов
npx playwright test  # E2E тесты
```

## Технологический стек

### Frontend
- React + Vite
- TypeScript
- React Router
- Zustand (UI)
- React Query (серверные данные)
- Tailwind CSS + shadcn/ui
- Zod (валидация)

### Backend
- Node.js
- TypeScript
- Vercel Serverless Functions
- Zod (валидация)
- Supabase (PostgreSQL + Auth)

### Тестирование
- Vitest
- React Testing Library
- Playwright

### Качество кода
- ESLint
- Prettier
- TypeScript strict mode
- GitHub Actions

## Развертывание

### Локальная разработка

1. `npm install`
2. `npx supabase start` (нужен Docker), скопировать `.env.example` в `.env` и вписать `API URL` и `anon key` из вывода.
3. `npx vercel dev` — поднимает клиент и `/api/*` на одном порту (при первом запуске потребуется `vercel login` / `vercel link`).
4. Проверка: `curl http://localhost:3000/api/health`.

Работа с БД:

- `npx supabase db reset` — применить миграции к локальной БД;
- `npm run db:types` — перегенерировать `api/_lib/database.types.ts` после изменения миграций (файл не править руками);
- RLS-тесты (нужны service-role ключ и остальные переменные из `.env`, см. `.env.example`): `set -a; source .env; set +a; npm run test --workspace=api`. Без ключа тесты БД пропускаются.

### Развертывание в Vercel

```bash
npm run build
vercel --prod
```

## Архитектурные принципы

1. **Тонкий клиент + серверные функции + управляемая БД**
2. **Нет прямого доступа браузера к Supabase** - все запросы идут через `/api/`
3. **Золотое правило маршрутизации**: Фронтенд никогда не обращается напрямую к Supabase
4. **Разделение ответственности**:
   - Клиент: отображение и ввод
   - API: валидация, бизнес-логика, обращение к Supabase
   - Supabase: хранение, RLS, аутентификация

## Конвенции кодирования

### TypeScript
- Весь код на TypeScript с включенным строгим режимом
- `any` допустим только с объяснением `// TODO`

### React
- Функциональные компоненты + хуки
- Props типизируются через интерфейсы или типы

### Валидация
- Входные данные валидируются через Zod в API-функциях

### Обработка ошибок
- Стандартизированный формат ответов: `{ data: ..., error: ... }`
- HTTP-статусы: 400, 401, 403, 404, 500

## Совместное использование

1. Прочитайте `PRODUCT.md`, `ARCHITECTURE.md`, `ADR-001.md`
2. Определите, к какой фиче (`features/*`) относится задача
3. Проверьте существующие компоненты для переиспользования

## Заключение

Этот проект является основой для реализации MVP сервиса совместного владения техникой. Все бизнес-функциональности еще предстоит реализовать.

---

**Примечание**: Это начальный набор файлов. Бизнес-логика, компоненты и тесты будут добавлены в ходе разработки.
