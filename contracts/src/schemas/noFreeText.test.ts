/**
 * The test that keeps English out of the contracts.
 *
 * «Mai testo tradotto in un contratto»: it holds for the **validation messages**
 * too, which is the side door the rule was walked through for a year. A Zod message
 * is a sentence shown to a person, so the only thing a schema may put there is a
 * **key** of `VALIDATION_MESSAGE_KEYS`; the words live in `@nutrevo/i18n`.
 *
 * The scan is on the source, not on the parsed schemas, because a message that is
 * never triggered by a test is exactly the one that would slip through.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it as test } from "vitest";
import { VALIDATION_MESSAGE_KEYS } from "../domain/validationMessage.js";

const HERE = dirname(fileURLToPath(import.meta.url));

/** The calls and the properties whose argument is a message shown to a person. */
const TRIGGERS = [
  ".min(",
  ".max(",
  ".length(",
  ".int(",
  ".positive(",
  ".nonnegative(",
  ".gt(",
  ".lt(",
  ".regex(",
  ".email(",
  ".url(",
  ".startsWith(",
  ".endsWith(",
  ".refine(",
  ".superRefine(",
  "message:",
  "error:",
];

/** Comments are prose by definition: they are not contract text. */
function withoutComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, "");
}

/** The text of a call's arguments, from the open parenthesis to its match. */
function balancedArguments(source: string, open: number): string {
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    const char = source[i];
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(open + 1, i);
      }
    }
  }
  return source.slice(open + 1);
}

/**
 * Every string or template literal in a piece of source that could be a sentence.
 *
 * A `refine` carries its predicate inside the very parentheses that carry its
 * message, so the scan also sees the literals of the predicate: `"custom"`,
 * `"malformed"`, a path segment. **Prose is what starts with a capital or holds a
 * space**, which is true of every English message a schema ever wrote and of none
 * of those codes. A key is neither, and is allowed anyway by the list.
 */
function literalsIn(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/"([^"\\]*(?:\\.[^"\\]*)*)"|`([^`]*)`/g)) {
    const literal = match[1] ?? match[2] ?? "";
    if (/^[A-Z]/.test(literal) || literal.includes(" ")) {
      found.push(literal);
    }
  }
  return found;
}

/** The literals a trigger puts in front of a person, file by file. */
function messageLiteralsOf(source: string): string[] {
  const clean = withoutComments(source);
  const found: string[] = [];

  for (const trigger of TRIGGERS) {
    let from = 0;
    for (;;) {
      const at = clean.indexOf(trigger, from);
      if (at === -1) {
        break;
      }
      from = at + trigger.length;
      if (trigger.endsWith("(")) {
        found.push(
          ...literalsIn(balancedArguments(clean, at + trigger.length - 1)),
        );
        continue;
      }
      // A property: its value runs to the comma or the brace that closes it.
      const rest = clean.slice(from);
      const end = rest.search(/[,}\n]/);
      found.push(...literalsIn(end === -1 ? rest : rest.slice(0, end)));
    }
  }

  return found;
}

const SCHEMA_FILES = readdirSync(HERE)
  .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
  .sort();

describe("the schemas of the contract", () => {
  test("say which schema files were scanned", () => {
    expect(SCHEMA_FILES.length).toBeGreaterThan(10);
  });

  test.each(SCHEMA_FILES)("%s holds no free text in a message", (name) => {
    const literals = messageLiteralsOf(readFileSync(join(HERE, name), "utf8"));
    const keys: readonly string[] = VALIDATION_MESSAGE_KEYS;
    expect(literals.filter((literal) => !keys.includes(literal))).toEqual([]);
  });
});
