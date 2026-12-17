/**
 * How the REST client is generated.
 *
 * `npm run api:codegen` (from the root) reads `contracts/openapi.json` and writes one
 * file per OpenAPI tag under `src/generated/`. Nothing in there is ever written by hand:
 * a client that looks wrong means a contract that is wrong — fix `contracts/src/`, run
 * `npm run contracts:build`, then regenerate (CLAUDE.md, «Il flusso contract-first»).
 *
 * `npm run contracts:check` fails when the generated files drift from the contract.
 *
 * **Why `.mjs` and not `.ts`.** The codegen CLI loads its config with `createRequire`
 * and only transpiles TypeScript when `esbuild-runner` or `ts-node` is installed; neither
 * is, and neither is wanted. Node 24 requires an ES module synchronously, so a plain
 * `.mjs` config loads with no loader and no new dependency.
 *
 * Paths are relative to this file: the CLI changes directory to it before reading it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

/** Where the generated files go, one per tag of the contract. */
const GENERATED_DIR = "./src/generated";

/**
 * The operations of the contract, grouped the way `contracts/src/registry.ts` tags them.
 * Written out instead of derived so that an operation added to the contract without a
 * line here shows up as a missing hook, not as a silently misplaced one.
 */
const ENDPOINTS_BY_TAG = {
  health: ["getHealth"],
  capabilities: ["getCapabilities"],
  auth: [
    "login",
    "getCurrentUser",
    "refreshSession",
    "register",
    "requestPasswordReset",
    "resetPassword",
    "changePassword",
    "getAuthProviders",
    "startOAuth",
    "completeOAuth",
  ],
  products: [
    "listProducts",
    "getProduct",
    "listProductAlternatives",
    "getProductEvaluation",
  ],
  lookups: ["createLookup", "getLookup", "selectLookupCandidate"],
  reviewEdits: ["listEvaluationReviewEdits", "submitReviewEdit"],
  productReports: ["reportProduct"],
  admin: [
    "listReviewEdits",
    "approveReviewEdit",
    "rejectReviewEdit",
    "listProductReports",
    "setProductReportStatus",
    "createProduct",
    "extractProduct",
    "retireProduct",
    "updateProduct",
    "getProviderUsage",
  ],
  rankings: ["listRankingCategories", "getRanking"],
  me: [
    "listFavorites",
    "addFavorite",
    "removeFavorite",
    "listHistory",
    "recordHistoryEntry",
    "deleteHistoryEntry",
    "getDietaryPreferences",
    "updateDietaryPreferences",
  ],
  pets: ["listPets", "createPet", "getPet", "updatePet", "deletePet"],
  scan: ["refineScanText"],
};

// The generator writes files, it does not make folders. Harmless when it is already there.
mkdirSync(resolve(process.cwd(), GENERATED_DIR), { recursive: true });

/** Said at the top of every generated file, so nobody edits one by mistake. */
const BANNER = `// @generated — do not edit.
// Written by \`npm run api:codegen\` from contracts/openapi.json.
// Change the contract in contracts/src/, run \`npm run contracts:build\`, then regenerate.
`;

const outputFiles = Object.fromEntries(
  Object.entries(ENDPOINTS_BY_TAG).map(([tag, operations]) => [
    `${GENERATED_DIR}/${tag}.ts`,
    {
      exportName: `generated${tag[0].toUpperCase()}${tag.slice(1)}Api`,
      filterEndpoints: [...operations],
    },
  ]),
);

/**
 * The codegen CLI has no banner option, so the banner is put in right after it has
 * written the files (it writes them synchronously, before the process exits).
 * Idempotent: a file that already carries the banner is left alone, which is what keeps
 * `contracts:check` stable. Exits non zero when a file the config promised is missing.
 */
process.on("exit", (code) => {
  if (code !== 0) {
    return;
  }
  for (const outputFile of Object.keys(outputFiles)) {
    const path = resolve(process.cwd(), outputFile);
    if (!existsSync(path)) {
      process.stderr.write(`api:codegen did not write ${outputFile}\n`);
      process.exitCode = 1;
      return;
    }
    const source = readFileSync(path, "utf8");
    if (source.startsWith("// @generated")) {
      continue;
    }
    writeFileSync(path, `${BANNER}\n${source}`, "utf8");
  }
});

/** @type {import("@rtk-query/codegen-openapi").ConfigFile} */
const config = {
  schemaFile: "../../../contracts/openapi.json",
  apiFile: "./src/baseApi.ts",
  apiImport: "baseApi",
  hooks: { queries: true, lazyQueries: true, mutations: true },
  // Tags are attached by hand in `src/enhanced/`, where the invalidations live.
  tag: false,
  useUnknown: true,
  outputFiles,
};

export default config;
