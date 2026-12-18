import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores([
    "**/dist/",
    "**/coverage/",
    "test-results/",
    "playwright-report/",
    "api/_lib/database.types.ts",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    plugins: { "simple-import-sort": simpleImportSort },
    rules: {
      "simple-import-sort/imports": "error",
      "simple-import-sort/exports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { ignoreRestSiblings: true, argsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["client/**/*.{ts,tsx}"],
    extends: [
      react.configs.flat.recommended,
      react.configs.flat["jsx-runtime"],
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: { globals: globals.browser },
    // "detect" calls context.getFilename(), removed in ESLint 10; keep in sync with client/package.json.
    settings: { react: { version: "18.3" } },
  },
  {
    files: [
      "api/**/*.ts",
      "*.{js,mjs,ts}",
      "client/*.{js,cjs,ts}",
      "tests/**/*.ts",
    ],
    languageOptions: { globals: globals.node },
  },
  prettier,
);
