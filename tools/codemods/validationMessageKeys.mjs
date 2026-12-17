#!/usr/bin/env node
/**
 * Le due modifiche meccaniche del passaggio «messaggi di validazione come chiavi».
 *
 * Uso, dalla radice del repository:
 *   node tools/codemods/validationMessageKeys.mjs --dry-run   # stampa il piano
 *   node tools/codemods/validationMessageKeys.mjs             # scrive
 *
 * Passo A — gli hook di `frontend/packages/business-logic/src`: `zodResolver(` di
 * `@hookform/resolvers/zod` diventa `contractResolver(` di
 * `../forms/contractResolver.js`, che parla in chiavi invece che nell'inglese di Zod.
 *
 * Passo B — le schermate di `frontend/apps/{web,mobile}/src`: ogni lettura di
 * `…error…?.message` diventa `fieldMessage(…error…)`, con l'import aggiunto da
 * `../i18n/fieldMessage`. Le letture di `error.message` di un `Error` di JavaScript
 * non si toccano: il filtro è il nome, che deve finire per `error` preceduto da un
 * punto (`fieldState.error`, `errors.recipe?.ingredients`).
 *
 * È deterministico e idempotente: un file già convertito non ha più nulla da
 * convertire, e il secondo giro non scrive. I controlli finali sono in fondo e
 * escono con stato diverso da 0 se qualcosa non torna.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { readdirSync, statSync } from "node:fs";
import { join, relative, dirname, resolve } from "node:path";

const ROOT = resolve(process.cwd());
const DRY = process.argv.includes("--dry-run");

const HOOKS_DIR = join(ROOT, "frontend/packages/business-logic/src");
const APP_DIRS = [
  join(ROOT, "frontend/apps/web/src"),
  join(ROOT, "frontend/apps/mobile/src"),
];

/** Ogni file di codice sotto una cartella, senza i test e senza node_modules. */
function sourcesOf(dir) {
  const found = [];
  for (const name of readdirSync(dir).sort()) {
    if (name === "node_modules") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      found.push(...sourcesOf(path));
      continue;
    }
    if (!/\.tsx?$/.test(name) || /\.test\.tsx?$/.test(name)) continue;
    found.push(path);
  }
  return found;
}

/**
 * L'import da aggiungere, subito dopo l'ultimo import del file.
 *
 * Gli import si cercano per riga e non con una sola espressione regolare sull'intero
 * file: un import su più righe finisce alla prima riga che chiude con `;`, e cercare
 * «il punto e virgola» nel testo intero porterebbe la riga in fondo al file.
 */
function withImport(source, statement) {
  if (source.includes(statement)) return source;
  const lines = source.split("\n");
  let after = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (!lines[i].startsWith("import ")) continue;
    let end = i;
    while (end < lines.length && !lines[end].trimEnd().endsWith(";")) end += 1;
    after = Math.min(end, lines.length - 1);
  }
  if (after === -1) return `${statement}\n${source}`;
  lines.splice(after + 1, 0, statement);
  return lines.join("\n");
}

/** Passo A: il resolver. */
function convertHook(source) {
  if (!source.includes("zodResolver")) return source;
  let next = source.replace(
    /import \{ zodResolver \} from "@hookform\/resolvers\/zod";\n/g,
    "",
  );
  next = next.replace(/\bzodResolver\(/g, "contractResolver(");
  return withImport(next, 'import { contractResolver } from "RESOLVER_PATH";');
}

/**
 * Passo B: le letture del messaggio.
 *
 * Il nome deve finire per `error` o `error?`, altrimenti è l'`Error` di JavaScript:
 * `fieldState.error?.message` sì, `error.message` dentro `reasonOf(error: Error)` no.
 */
const MESSAGE_READ =
  /\b((?:[A-Za-z_$][\w$]*)(?:\??\.[A-Za-z_$][\w$]*|\?\.\[\d+\]|\[\d+\])+?)\??\.message\b/g;

/**
 * L'idioma dello sparso, che è il solo modo in cui le schermate passano il messaggio.
 *
 * `{...(X?.message === undefined ? {} : { errorMessage: X.message })}` diventa
 * `{...fieldMessageProps(X)}`: una chiamata sola, che `exactOptionalPropertyTypes`
 * accetta, mentre il ternario con due chiamate no.
 */
const SPREAD_IDIOM =
  /\{\s*\.\.\.\(\s*(?:fieldMessage\(([^()]+)\)|([\w$.?[\]]+?)\?\.message)\s*===\s*undefined\s*\?\s*\{\}\s*:\s*\{\s*errorMessage:\s*(?:fieldMessage\([^()]+\)|[\w$.?[\]]+?\.message)\s*\}\s*,?\s*\)\s*\}/gs;

function convertScreen(source) {
  let changed = false;
  const normalised = source.replace(SPREAD_IDIOM, (whole, wrapped, bare) => {
    const target = wrapped ?? bare;
    if (target === undefined) return whole;
    if (!/(^|[.?])errors?(\?|\.|$)/.test(`.${target}`)) return whole;
    changed = true;
    return `{...fieldMessageProps(${target.trim()})}`;
  });
  let next = normalised.replace(MESSAGE_READ, (whole, target) => {
    // Solo gli errori di un campo: il nome contiene un segmento `error`/`errors`.
    if (!/(^|[.?])errors?(\?|\.|$)/.test(`.${target}`)) return whole;
    changed = true;
    return `fieldMessage(${target})`;
  });
  if (!changed) return source;
  // Un import già messo da un giro precedente se ne va: si riscrive con i nomi
  // che servono adesso, e il codemod resta idempotente.
  next = next.replace(
    /^import \{[^}]*\} from "[^"]*i18n\/fieldMessage";\n/gm,
    "",
  );
  const names = [];
  if (next.includes("fieldMessageProps(")) names.push("fieldMessageProps");
  if (/fieldMessage\(/.test(next)) names.push("fieldMessage");
  return withImport(
    next,
    `import { ${names.join(", ")} } from "FIELD_MESSAGE_PATH";`,
  );
}

/** Il percorso relativo di un modulo, con le barre e il punto davanti. */
function relativeTo(fromFile, toFile) {
  const path = relative(dirname(fromFile), toFile).replaceAll("\\", "/");
  return path.startsWith(".") ? path : `./${path}`;
}

const plan = [];

const RESOLVER_FILE = join(HOOKS_DIR, "forms/contractResolver.ts");

for (const file of sourcesOf(HOOKS_DIR)) {
  if (file === RESOLVER_FILE) continue;
  const source = readFileSync(file, "utf8");
  if (!source.includes("zodResolver")) continue;
  const resolverPath = `${relativeTo(file, join(HOOKS_DIR, "forms/contractResolver"))}.js`;
  const next = convertHook(source).replace("RESOLVER_PATH", resolverPath);
  if (next !== source) plan.push({ file, next, step: "A resolver" });
}

for (const dir of APP_DIRS) {
  for (const file of sourcesOf(dir)) {
    const source = readFileSync(file, "utf8");
    const helperPath = relativeTo(file, join(dir, "i18n/fieldMessage"));
    const next = convertScreen(source).replace(
      "FIELD_MESSAGE_PATH",
      helperPath,
    );
    if (next !== source) plan.push({ file, next, step: "B messaggio" });
  }
}

for (const { file, step } of plan) {
  console.log(`${step}  ${relative(ROOT, file)}`);
}
console.log(
  `\n${String(plan.length)} file da cambiare${DRY ? " (prova a vuoto)" : ""}`,
);

if (DRY) process.exit(0);

for (const { file, next } of plan) writeFileSync(file, next);

// Controlli finali: quello che il codemod prometteva deve essere vero adesso.
let failures = 0;
for (const file of sourcesOf(HOOKS_DIR)) {
  if (file === RESOLVER_FILE) continue;
  if (readFileSync(file, "utf8").includes("zodResolver")) {
    console.error(`resta uno zodResolver: ${relative(ROOT, file)}`);
    failures += 1;
  }
}
for (const dir of APP_DIRS) {
  for (const file of sourcesOf(dir)) {
    const source = readFileSync(file, "utf8");
    for (const [whole, target] of source.matchAll(MESSAGE_READ)) {
      if (/(^|[.?])errors?(\?|\.|$)/.test(`.${target}`)) {
        console.error(`resta una lettura: ${relative(ROOT, file)} — ${whole}`);
        failures += 1;
      }
    }
  }
}

if (failures > 0) {
  console.error(`\n${String(failures)} controlli falliti`);
  process.exit(1);
}
console.log("controlli finali: tutto a posto");
