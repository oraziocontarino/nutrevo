/**
 * Turns the tokens into CSS custom properties. Pure TypeScript: it returns a
 * string, it does not touch the disk — `scripts/generate-theme-css.ts` writes it.
 *
 * The name of a variable is derived mechanically from the path of the token:
 *   colors.level.good  →  --nv-color-level-good
 *   spacing.md         →  --nv-space-md
 *   typography.size.lg →  --nv-type-size-lg
 *   controlSizes.md    →  --nv-control-size-md
 *
 * Numbers carry the unit their group implies (px, ms); strings go through as
 * they are. Two runs produce the same bytes: the order is the declaration order.
 */
import { darkColors, lightColors, type ThemeColors } from "./colors";
import { borderWidths } from "./borderWidths";
import { breakpoints } from "./breakpoints";
import { controlSizes } from "./controlSizes";
import { durations } from "./durations";
import { focusRing } from "./focusRing";
import { iconSizes } from "./iconSizes";
import { radii } from "./radii";
import { safeArea } from "./safeArea";
import { shadows } from "./shadows";
import { spacing } from "./spacing";
import { typography } from "./typography";
import { zIndex } from "./zIndex";

type TokenLeaf = string | number;
type TokenTree = { readonly [key: string]: TokenLeaf | TokenTree };

export type CssVariable = { readonly name: string; readonly value: string };

export const GENERATED_HEADER =
  "/* @generated — do not edit, run: npm run tokens:css -w @nutrevo/design-system */";

const kebab = (key: string): string =>
  key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** The unit a numeric token carries, decided by the group it belongs to. */
const unitFor = (path: readonly string[]): string => {
  const [group, subgroup] = path;
  if (group === "space" || group === "radius") return "px";
  if (group === "border-width" || group === "focus-ring") return "px";
  if (group === "control-size" || group === "icon-size") return "px";
  if (group === "breakpoint") return "px";
  if (group === "duration") return "ms";
  if (group === "type" && subgroup === "size") return "px";
  return "";
};

const isLeaf = (value: TokenLeaf | TokenTree): value is TokenLeaf =>
  typeof value === "string" || typeof value === "number";

export const flattenTokens = (
  tree: TokenTree,
  path: readonly string[] = [],
): CssVariable[] =>
  Object.entries(tree).flatMap(([key, value]) => {
    const here = [...path, kebab(key)];
    if (!isLeaf(value)) return flattenTokens(value, here);
    const unit = typeof value === "number" ? unitFor(here) : "";
    return [{ name: `--nv-${here.join("-")}`, value: `${value}${unit}` }];
  });

/** Everything that does not change with the theme. */
const invariantTokens: TokenTree = {
  space: spacing,
  radius: radii,
  borderWidth: borderWidths,
  focusRing,
  controlSize: controlSizes,
  iconSize: iconSizes,
  type: typography,
  shadow: shadows,
  duration: durations,
  z: zIndex,
  /**
   * Documentation only, and on purpose: a `@media` cannot read a custom
   * property, so a breakpoint is written out as a number in the query and
   * named in the comment above it. See `breakpoints.ts`.
   */
  breakpoint: breakpoints,
  /** `env()` resolves where the variable is used, so these do work anywhere. */
  safeArea,
};

const colorTokens = (colors: ThemeColors): TokenTree => ({ color: colors });

const block = (selector: string, variables: readonly CssVariable[]): string =>
  [
    `${selector} {`,
    ...variables.map(({ name, value }) => `  ${name}: ${value};`),
    "}",
  ].join("\n");

/** The whole of `src/web/theme.css`, header included, trailing newline included. */
export const renderThemeCss = (): string =>
  [
    GENERATED_HEADER,
    "",
    block(":root", [
      ...flattenTokens(invariantTokens),
      ...flattenTokens(colorTokens(lightColors)),
    ]),
    "",
    block('[data-theme="dark"]', flattenTokens(colorTokens(darkColors))),
    "",
  ].join("\n");
