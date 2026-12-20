import { architecture } from "./scripts/feature-architecture.mjs";
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

/** Flat ESLint config for the TanStack Start app-builder template. */
export default tseslint.config(
  {
    ignores: [
      "dist/**",
      ".output/**",
      ".vercel/**",
      ".nitro/**",
      "node_modules/**",
      "src/routeTree.gen.ts",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs,cjs}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    files: ["src/**/*.{js,jsx,ts,tsx}"],
    plugins: { architecture },
    rules: { "architecture/boundaries": "error" },
  },
  {
    files: ["src/features/**/*.{js,jsx,ts,tsx}"],
    rules: { "architecture/layout": "error" },
  },
  {
    files: ["src/features/**/components/**/*.{jsx,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.name=/^(fetch|useState|useReducer|useEffect|useLayoutEffect)$/], CallExpression[callee.object.name='React'][callee.property.name=/^(useState|useReducer|useEffect|useLayoutEffect)$/]",
          message: "Move state, effects and requests into a custom hook.",
        },
        {
          selector:
            "JSXOpeningElement:has(JSXAttribute[name.name='role'][value.value='tab']) > JSXAttribute[name.name='aria-pressed']",
          message: "Use aria-selected for tabs.",
        },
      ],
    },
  },
  // Disable rules that conflict with Prettier formatting.
  prettier,
);
