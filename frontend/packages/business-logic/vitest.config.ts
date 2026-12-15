import { defineConfig } from "vitest/config";

/**
 * The hooks are proved in jsdom, because a renderer needs a document. Nothing of the
 * package itself touches one: the environment is here for `@testing-library/react`,
 * and `src/test/setup.ts` only unmounts what a test rendered.
 */
export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.ts"],
  },
});
