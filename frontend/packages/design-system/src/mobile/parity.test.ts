/**
 * The test that keeps the two platforms the same shape.
 *
 * The rule of the design system is that `web/` and `mobile/` export the same
 * names: whoever reads one application recognises the other. That rule decays
 * silently — somebody adds a component to the web, ships it, and the mobile
 * gap is found months later by the person who needed it.
 *
 * So the two `index.ts` are compared here, and every difference has to be
 * written down in `EXCEPTIONS` below with the reason it exists. Adding a
 * component to one side only turns red immediately.
 *
 * It reads the two files as text instead of importing them: importing
 * `mobile/index.ts` would load React Native, which needs Metro, and importing
 * `web/index.ts` would load the stylesheets. The export list is a syntactic
 * fact, and this reads it syntactically.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** A name that exists on one side only, and why that is not a bug. */
type Exception = { readonly name: string; readonly reason: string };

const WEB_ONLY: readonly Exception[] = [
  {
    name: "DESIGN_SYSTEM_WEB_VERSION",
    reason: "the version marker of each entry point carries its platform",
  },
  {
    name: "toListBoxSelection",
    reason:
      "translates react-aria's `Selection`, a type that does not exist on React Native",
  },
  {
    name: "fromListBoxSelection",
    reason:
      "translates react-aria's `Selection`, a type that does not exist on React Native",
  },
];

const MOBILE_ONLY: readonly Exception[] = [
  {
    name: "DESIGN_SYSTEM_MOBILE_VERSION",
    reason: "the version marker of each entry point carries its platform",
  },
  {
    name: "ThemeProvider",
    reason:
      "React Native has no CSS custom properties: the theme travels by context, the web reads theme.css",
  },
  {
    name: "ThemeProviderProps",
    reason: "the props of ThemeProvider, which exists on this platform only",
  },
  {
    name: "useTheme",
    reason:
      "the only way to reach a colour on React Native; on the web a colour is a var(--nv-…)",
  },
];

const read = (entry: "web" | "mobile"): string =>
  readFileSync(new URL(`../${entry}/index.ts`, import.meta.url), "utf8");

/** Strips block and line comments, so a name quoted in prose is not counted. */
const withoutComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

/**
 * Every name an `index.ts` exports: the braces of a re-export, plus the
 * declarations it makes itself. `type` qualifiers are dropped — a component
 * and its props type are both part of the surface — and `a as b` counts as
 * `b`, which is the name the caller writes.
 */
const exportedNames = (source: string): ReadonlySet<string> => {
  const clean = withoutComments(source);
  const names = new Set<string>();

  for (const group of clean.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)) {
    const body = group[1] ?? "";
    for (const part of body.split(",")) {
      const trimmed = part.trim().replace(/^type\s+/, "");
      if (trimmed.length === 0) continue;
      const alias = /\sas\s+(\w+)$/.exec(trimmed);
      names.add(alias?.[1] ?? trimmed);
    }
  }

  for (const declaration of clean.matchAll(
    /export\s+(?:const|function|class|type|interface)\s+(\w+)/g,
  )) {
    const name = declaration[1];
    if (name !== undefined) names.add(name);
  }

  return names;
};

const web = exportedNames(read("web"));
const mobile = exportedNames(read("mobile"));

const sorted = (names: Iterable<string>): string[] => [...names].sort();
const only = (
  from: ReadonlySet<string>,
  other: ReadonlySet<string>,
): string[] => sorted([...from].filter((name) => !other.has(name)));

describe("web and mobile export the same names", () => {
  it("finds something to compare on both sides", () => {
    expect(web.size).toBeGreaterThan(30);
    expect(mobile.size).toBeGreaterThan(30);
  });

  it("has no web export missing from mobile but the declared exceptions", () => {
    expect(only(web, mobile)).toEqual(sorted(WEB_ONLY.map((e) => e.name)));
  });

  it("has no mobile export missing from web but the declared exceptions", () => {
    expect(only(mobile, web)).toEqual(sorted(MOBILE_ONLY.map((e) => e.name)));
  });

  it("really exports every name the exceptions claim", () => {
    for (const exception of WEB_ONLY) expect(web).toContain(exception.name);
    for (const exception of MOBILE_ONLY) {
      expect(mobile).toContain(exception.name);
    }
  });

  it("gives a reason for every exception", () => {
    for (const exception of [...WEB_ONLY, ...MOBILE_ONLY]) {
      expect(exception.reason.length).toBeGreaterThan(20);
    }
  });

  it("exports every component of the inventory on both sides", () => {
    const inventory = [
      "Button",
      "TextField",
      "TextArea",
      "SearchField",
      "Select",
      "Checkbox",
      "RadioGroup",
      "Radio",
      "Switch",
      "Dialog",
      "Card",
      "Badge",
      "Tag",
      "Spinner",
      "Skeleton",
      "EmptyState",
      "Alert",
      "Tabs",
      "ListBox",
      "ListBoxItem",
      "FormField",
      "ScoreGauge",
      "ScaleBar",
      "CriterionRow",
      "AdditiveCard",
      "IngredientList",
      "RankingRow",
      "BarcodeScanner",
    ];
    for (const component of inventory) {
      expect(web).toContain(component);
      expect(mobile).toContain(component);
    }
  });
});
