import { defineConfig } from 'vitest/config';

// Лежит в _lib: Vercel превращает в функцию каждый .ts в api/, кроме путей с префиксом _.

export default defineConfig({
  test: { environment: 'node', include: ['**/*.test.ts'] },
});
