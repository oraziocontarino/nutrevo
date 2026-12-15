import { defineConfig } from "vitest/config";

/**
 * No environment and no setup: the package holds strings and `Intl`, and the only
 * test it needs runs in plain Node.
 */
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
