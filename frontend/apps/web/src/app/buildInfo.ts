/**
 * Which build is on screen.
 *
 * The application is opened from a bookmark, and a browser is very good at
 * serving yesterday's bundle out of its cache. The version and the commit are
 * written at the bottom of the navigation so the answer to «am I looking at the
 * new one?» is read, not guessed.
 *
 * The three identifiers are replaced at build time by `define` in
 * `vite.config.ts`; they are declared here — `declare const`, erased by the
 * compiler — so the app sees three strings and never an `any`.
 */
declare const __NV_VERSION__: string;
declare const __NV_COMMIT__: string;
declare const __NV_BUILT_AT__: string;

export const buildInfo = {
  /** The `version` of `@nutrevo/web`, e.g. `0.1.0`. */
  version: __NV_VERSION__,
  /** The short sha of the commit, or `sconosciuto` outside a repository. */
  commit: __NV_COMMIT__,
  /** When the bundle was built, ISO 8601. It belongs in a tooltip, not on screen. */
  builtAt: __NV_BUILT_AT__,
} as const;

/** What is shown: `v0.1.0 · a1b2c3d`. */
export const buildLine = `v${buildInfo.version} · ${buildInfo.commit}`;
