// Flat config (ESLint 9) for the whole monorepo.
// The project rules of CLAUDE.md ("Regole che non si discutono") are enforced
// here: the skills explain them, the lint imposes them.
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import prettier from "eslint-config-prettier";

const RULES_DOC = "CLAUDE.md, «Regole che non si discutono»";

/** The single place where HTTP may be spoken by hand. */
const BASE_API = "frontend/packages/api-client/src/baseApi.ts";
const HTTP_MESSAGE = `HTTP only through RTK Query: the single exception is the baseQuery in ${BASE_API} (${RULES_DOC}).`;

/** Rule: schemas are written with Zod only. */
const schemaLibraries = ["yup", "joi", "class-validator"].map((name) => ({
  name,
  message: `Schemas are written with Zod only, in contracts/ (${RULES_DOC}).`,
}));

/** Rule: HTTP goes through RTK Query, never through a hand written client. */
const httpClients = [{ name: "axios", message: HTTP_MESSAGE }];

const httpGlobals = [
  { name: "fetch", message: HTTP_MESSAGE },
  { name: "XMLHttpRequest", message: HTTP_MESSAGE },
];

const httpProperties = ["window", "globalThis", "global", "self"].flatMap(
  (object) => [
    { object, property: "fetch", message: HTTP_MESSAGE },
    { object, property: "XMLHttpRequest", message: HTTP_MESSAGE },
  ],
);

/** Rule: no redux-saga, anywhere. */
const sagaPatterns = [
  {
    group: ["redux-saga", "redux-saga/**"],
    message: `No redux-saga: side effects live in RTK Query, the rest in createListenerMiddleware (${RULES_DOC}).`,
  },
];

/** Rule: the generated endpoints are reached through api-client/src/enhanced/. */
const generatedPatterns = [
  {
    group: [
      "**/generated",
      "**/generated/**",
      "@nutrevo/api-client/generated",
      "@nutrevo/api-client/generated/*",
    ],
    message: `Generated endpoints are imported only inside frontend/packages/api-client/src/enhanced/: everybody else uses the hooks that enhanced/ exports (${RULES_DOC}).`,
  },
];

/** Rule: design-system knows neither api-client, nor business-logic, nor the domain itself. */
const designSystemPatterns = [
  {
    group: [
      "@nutrevo/api-client",
      "@nutrevo/api-client/**",
      "@nutrevo/business-logic",
      "@nutrevo/business-logic/**",
      "@nutrevo/i18n",
      "@nutrevo/i18n/**",
    ],
    message: `design-system knows neither api-client, nor business-logic, nor i18n: a component receives its data — and its labels — as props, the app stitches hooks, words and components together (${RULES_DOC}).`,
  },
  {
    // The surprising one, and the most useful. A component that takes an `Evaluation`
    // cannot be reused, cannot be tested without building a valid domain object, and
    // changes every time the contract changes. ScoreGauge takes `score: number` and
    // `grade: "A" | ... | "E"`, never an Evaluation.
    group: ["@nutrevo/contracts", "@nutrevo/contracts/**"],
    message: `design-system takes primitives, not domain types: no @nutrevo/contracts here (${RULES_DOC}).`,
  },
];

/**
 * Rule: business-logic is platform agnostic, and wordless.
 *
 * `@nutrevo/i18n` is in the list for the second reason. A hook gives back stable
 * keys and typed state — `labelKey`, `reasonKey`, a discriminated union — and the
 * app turns them into Italian. The day a hook gives back a sentence, every screen
 * that wanted to word it differently has to undo the hook, and the rule that holds
 * the project together is gone.
 */
const businessLogicPatterns = [
  {
    group: [
      "@nutrevo/design-system",
      "@nutrevo/design-system/**",
      "react-dom",
      "react-dom/**",
      "react-native",
      "react-native/**",
    ],
    message: `business-logic is shared by web and mobile: no design-system, no react-dom, no react-native, no JSX (${RULES_DOC}).`,
  },
  {
    group: ["@nutrevo/i18n", "@nutrevo/i18n/**"],
    message: `business-logic returns keys and typed state, never a sentence: @nutrevo/i18n belongs to the apps (${RULES_DOC}).`,
  },
];

/** Rule: i18n is a leaf — it knows the contracts, and nothing else of the frontend. */
const i18nPatterns = [
  {
    group: [
      "@nutrevo/api-client",
      "@nutrevo/api-client/**",
      "@nutrevo/business-logic",
      "@nutrevo/business-logic/**",
      "@nutrevo/design-system",
      "@nutrevo/design-system/**",
    ],
    message: `i18n is a leaf: it keys its words on @nutrevo/contracts and imports nothing else of the frontend (${RULES_DOC}).`,
  },
];

/**
 * Rule: business-logic is platform agnostic at run time too, not only in its imports.
 *
 * Its `tsconfig.json` has to declare `lib: ["DOM"]` — without it the sources of
 * api-client it imports do not compile — and the price is that `document`, `window`
 * and friends are typed and look available. On React Native they do not exist, so the
 * guard the types cannot give is given here.
 */
const PLATFORM_MESSAGE = `business-logic runs on React Native too, where this does not exist: what depends on the platform comes in through TokenStorage or a prop (${RULES_DOC}).`;

const platformGlobals = [
  "document",
  "window",
  "navigator",
  "localStorage",
  "sessionStorage",
  "alert",
].map((name) => ({ name, message: PLATFORM_MESSAGE }));

/**
 * The same rule for the test files of business-logic, minus `react-dom` and the
 * testing library: `@testing-library/react` renders a hook through `react-dom`, and
 * there is no other way to prove that a retry stops on unmount. design-system and
 * react-native stay forbidden even here — a test is not a reason to reach into the
 * interface.
 */
const businessLogicTestPatterns = [
  {
    group: [
      "@nutrevo/design-system",
      "@nutrevo/design-system/**",
      "react-native",
      "react-native/**",
      "@nutrevo/i18n",
      "@nutrevo/i18n/**",
    ],
    message: `business-logic is shared by web and mobile: no design-system, no react-native, no JSX, no sentences (${RULES_DOC}).`,
  },
];

/** What every file is forbidden to import, wherever it lives. */
const basePaths = [...schemaLibraries, ...httpClients];
const basePatterns = [...sagaPatterns, ...generatedPatterns];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/generated/**",
      ".nx/**",
      "build/**",
      "coverage/**",
      "frontend/apps/web/dist/**",
      "playwright-report/**",
      "test-results/**",
      // mongosh / nginx helpers, not application code
      "infra/**",
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  // Everything, every workspace.
  {
    files: ["**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: basePaths, patterns: basePatterns },
      ],
    },
  },

  // Every TypeScript file, backend and contracts included.
  {
    files: ["**/*.{ts,mts,cts,tsx}"],
    rules: {
      // `verbatimModuleSyntax` is on: a type import says so.
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      // No `as` for free: an object literal is typed where it is declared.
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "as", objectLiteralTypeAssertions: "never" },
      ],
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-ignore": true,
          "ts-nocheck": true,
          "ts-check": false,
          "ts-expect-error": "allow-with-description",
          minimumDescriptionLength: 10,
        },
      ],
    },
  },

  // frontend: no hand written HTTP. baseApi.ts is the single exception.
  {
    files: ["frontend/**/*.{ts,tsx}"],
    ignores: [BASE_API],
    rules: {
      "no-restricted-globals": ["error", ...httpGlobals],
      "no-restricted-properties": ["error", ...httpProperties],
    },
  },

  // The direction of the dependencies, as CLAUDE.md draws it.
  // `no-restricted-imports` is replaced, not merged: each block repeats the base.
  {
    files: ["frontend/packages/design-system/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: basePaths,
          patterns: [...basePatterns, ...designSystemPatterns],
        },
      ],
    },
  },
  {
    files: ["frontend/packages/business-logic/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: basePaths,
          patterns: [...basePatterns, ...businessLogicPatterns],
        },
      ],
    },
  },
  {
    files: ["frontend/packages/i18n/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: basePaths, patterns: [...basePatterns, ...i18nPatterns] },
      ],
    },
  },

  // The production files of business-logic: no browser global, whatever `lib: ["DOM"]`
  // makes visible. The test files keep the exception they already have — they are
  // never shipped to either app — so they stay with the frontend rule above.
  // `no-restricted-globals` is replaced, not merged: the HTTP globals are repeated.
  {
    files: ["frontend/packages/business-logic/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-globals": ["error", ...httpGlobals, ...platformGlobals],
    },
  },

  // Proving a hook needs a renderer, and a renderer needs react-dom. The exception is
  // the test files of business-logic only: they are never shipped to either app, while
  // the production code next to them stays platform agnostic.
  {
    files: ["frontend/packages/business-logic/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: basePaths,
          patterns: [...basePatterns, ...businessLogicTestPatterns],
        },
      ],
    },
  },

  // enhanced/ is the one place allowed to read the generated endpoints.
  {
    files: ["frontend/packages/api-client/src/enhanced/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: basePaths, patterns: sagaPatterns },
      ],
    },
  },

  // React, in the frontend only.
  {
    files: ["frontend/**/*.{ts,tsx}"],
    languageOptions: {
      globals: { ...globals.browser },
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },

  // Node side: backend, contracts, tooling and the config files.
  {
    files: [
      "backend/**/*.ts",
      "contracts/**/*.ts",
      "tools/**/*.{js,mjs,ts}",
      "*.{js,mjs,cjs,ts}",
      "**/*.config.{js,mjs,ts}",
    ],
    languageOptions: {
      globals: { ...globals.node },
    },
  },

  prettier,
);
