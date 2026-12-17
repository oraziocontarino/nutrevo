// Metro, told about the workspace in writing.
//
// The sources of `@nutrevo/design-system` live three directories above this
// folder and their dependencies are hoisted to the repository root, which is
// the classic way a monorepo Metro build fails. Three settings answer it:
//
//   watchFolders          the repository root, so a change in a package
//                         reaches the bundler and fast refresh
//   nodeModulesPaths      the local folder *and* the hoisted root one
//   disableHierarchicalLookup  stops Metro walking up on its own; in a
//                         workspace that walk finds a second copy of react
//                         and the app dies on "Invalid hook call"
//
// Measured, not assumed: `npx expo export --platform ios` bundles 769 modules
// here. Running it again with this file moved away produced the same bundle,
// byte for byte — Expo SDK 58 already derives the workspace root by itself.
// The file stays because that default is Expo's to change and ours to depend
// on: written down, a future SDK cannot take it away quietly, and the three
// lines are the first place to look when resolution does break.
// Metro loads its own configuration with `require()` before any bundler runs,
// so this file has to stay CommonJS. `style/noCommonJs` is turned off for it,
// and for babel.config.js, by an override in the root biome.json.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../../..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];
config.resolver.disableHierarchicalLookup = true;

// TypeScript's NodeNext spelling, translated for Metro.
//
// The sources of `api-client` and `business-logic` write `from "./baseApi.js"`
// and mean `./baseApi.ts`: that is what `moduleResolution: "nodenext"` asks of
// an ESM source, and what `nutrevo-tsc` and Vite both understand. Metro does
// not — it looks for a file called `baseApi.js`, finds none, and the bundle
// fails on the first import of the package. (The web never saw this: Vite
// resolves the extension itself.)
//
// So: a **relative** specifier ending in `.js`, written in **one of our own
// sources**, is resolved without the extension. All three conditions matter —
// a `.js` import inside `node_modules` is a real file and must not be
// rewritten, and a bare or absolute specifier is not ours to touch. "Ours" is
// anything under the repository root that is not inside a `node_modules`, which
// covers `contracts/src` as well as `frontend/packages/*/src`.
const isOwnSource = (file) =>
  file.startsWith(workspaceRoot) &&
  !file.includes(`${path.sep}node_modules${path.sep}`);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    moduleName.startsWith(".") &&
    moduleName.endsWith(".js") &&
    isOwnSource(context.originModulePath)
  ) {
    return context.resolveRequest(
      context,
      moduleName.slice(0, -".js".length),
      platform,
    );
  }
  return context.resolveRequest(context, moduleName, platform);
};

// The platform-file rule of CLAUDE.md, measured instead of trusted.
//
// `xxx.ts` and `xxx.native.ts` only work if Metro prefers the `.native` one on
// iOS and Android. That is Metro's default, but after `expo prebuild` the
// native projects are ours, this file is ours, and the custom `resolveRequest`
// above sits in the middle of exactly that lookup: it hands Metro a specifier
// with the extension stripped, which is the moment platform extensions are
// chosen. A default plus a rewrite is not a guarantee.
//
// Measured on 2026-12-17, with `android/` generated: a pair of probe files in
// `business-logic/src`, imported from the app with the `.js` spelling that goes
// through `resolveRequest`, then `npx expo export --platform android`. The
// marker of the `.native.ts` file is in the bundle; the marker of the plain
// `.ts` file is not. Nothing below sets `resolver.sourceExts` or
// `resolver.platforms`, so the preference is the one Expo ships.
//
// If that ever has to be pinned down, it is `config.resolver.platforms` and the
// `native` entry of the platform extension list — but pin it only after a
// measurement shows the default has moved, not before.

module.exports = config;
