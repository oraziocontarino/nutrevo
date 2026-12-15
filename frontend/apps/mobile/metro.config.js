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
// so this file has to stay CommonJS. The alternative is an override in the root
// eslint.config.js, which is the Orchestrator's call and not this file's.
/* eslint-disable @typescript-eslint/no-require-imports -- metro.config.js is loaded by require() and cannot be ESM */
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

module.exports = config;
