import { defineConfig } from "vitest/config";

/**
 * No environment by default: almost everything this package proves is a table
 * of tokens, a pure helper or the parity of the two entry points, and those run
 * in plain Node. `parity.test.ts` in particular reads the two `index.ts` off
 * disk through `import.meta.url`, which jsdom rewrites into a URL that no
 * longer points at a file — so a blanket jsdom here breaks it.
 *
 * The one file that needs a document says so itself, with
 * `@vitest-environment jsdom` at the top: `web/Menu.test.tsx`, where the
 * question is what react-aria writes into the accessibility tree, and the only
 * honest way to ask is to render.
 *
 * `include` names `.tsx` as well, which the default would not: a test that
 * renders a component is written in the same syntax as the component.
 */
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
