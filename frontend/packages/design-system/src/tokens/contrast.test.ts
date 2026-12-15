/**
 * The reason the tokens are a package and not a stylesheet.
 *
 * Every text-on-surface pair and every level / grade colour on its own
 * background is measured here, in both themes, against WCAG 2.1 §1.4.3 and
 * §1.4.11: 4.5:1 for text, 3:1 for graphic elements.
 *
 * If a pair fails, the colour changes. The threshold does not.
 */
import { describe, expect, it } from "vitest";
import {
  colorThemes,
  type StatusTone,
  type ThemeColors,
  type ThemeName,
} from "./colors";

const TEXT_MINIMUM = 4.5;
const GRAPHIC_MINIMUM = 3;

/** One sRGB channel, linearised. WCAG 2.1 relative luminance. */
const channel = (eightBit: number): number => {
  const value = eightBit / 255;
  return value <= 0.03928
    ? value / 12.92
    : Math.pow((value + 0.055) / 1.055, 2.4);
};

const parseHex = (hex: string): readonly [number, number, number] => {
  const match = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (match === null || match[1] === undefined) {
    throw new Error(`Not a six digit hex colour: ${hex}`);
  }
  const digits = match[1];
  return [
    Number.parseInt(digits.slice(0, 2), 16),
    Number.parseInt(digits.slice(2, 4), 16),
    Number.parseInt(digits.slice(4, 6), 16),
  ];
};

export const relativeLuminance = (hex: string): number => {
  const [red, green, blue] = parseHex(hex);
  return (
    0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue)
  );
};

export const contrastRatio = (
  foreground: string,
  background: string,
): number => {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
};

type Pair = {
  readonly label: string;
  readonly foreground: string;
  readonly background: string;
  readonly minimum: number;
};

const SURFACES = ["surface", "surfaceRaised", "surfaceSunken"] as const;
const STATUS_TONES: readonly StatusTone[] = [
  "info",
  "success",
  "warning",
  "danger",
];
const INVERTED_BACKGROUNDS = [
  "surfaceInverted",
  "accent",
  "accentPressed",
  "danger",
  "dangerPressed",
] as const;

const pairsFor = (colors: ThemeColors): Pair[] => {
  const pairs: Pair[] = [];

  for (const surface of SURFACES) {
    for (const foreground of ["text", "textMuted"] as const) {
      pairs.push({
        label: `${foreground} on ${surface}`,
        foreground: colors[foreground],
        background: colors[surface],
        minimum: TEXT_MINIMUM,
      });
    }
    /*
     * `accent` is read as text, not only painted: it is the label of the
     * selected tab, of the selected chip and of the current destination of
     * the tab bar. So it is measured at 4.5:1, like any other text.
     */
    pairs.push({
      label: `accent on ${surface}`,
      foreground: colors.accent,
      background: colors[surface],
      minimum: TEXT_MINIMUM,
    });
    // Graphic elements: the dot, the band of the bar, the outline, the ring.
    for (const level of ["good", "moderate", "bad"] as const) {
      pairs.push({
        label: `level.${level} on ${surface}`,
        foreground: colors.level[level],
        background: colors[surface],
        minimum: GRAPHIC_MINIMUM,
      });
    }
    for (const grade of ["a", "b", "c", "d", "e"] as const) {
      pairs.push({
        label: `grade.${grade} on ${surface}`,
        foreground: colors.grade[grade],
        background: colors[surface],
        minimum: GRAPHIC_MINIMUM,
      });
    }
    for (const graphic of ["borderStrong", "focusRing"] as const) {
      pairs.push({
        label: `${graphic} on ${surface}`,
        foreground: colors[graphic],
        background: colors[surface],
        minimum: GRAPHIC_MINIMUM,
      });
    }
  }

  // The quiet status surfaces: anything drawn on one is measured on it.
  for (const tone of STATUS_TONES) {
    const { surface, border, text } = colors.status[tone];
    for (const [label, foreground] of [
      [`text on status.${tone}.surface`, colors.text],
      [`textMuted on status.${tone}.surface`, colors.textMuted],
      [`status.${tone}.text on its surface`, text],
    ] as const) {
      pairs.push({
        label,
        foreground,
        background: surface,
        minimum: TEXT_MINIMUM,
      });
    }
    pairs.push({
      label: `status.${tone}.border on its surface`,
      foreground: border,
      background: surface,
      minimum: GRAPHIC_MINIMUM,
    });
  }

  for (const background of INVERTED_BACKGROUNDS) {
    pairs.push({
      label: `textInverted on ${background}`,
      foreground: colors.textInverted,
      background: colors[background],
      minimum: TEXT_MINIMUM,
    });
  }

  return pairs;
};

describe("colour tokens meet WCAG contrast", () => {
  const themeNames: readonly ThemeName[] = ["light", "dark"];

  for (const themeName of themeNames) {
    describe(themeName, () => {
      const pairs = pairsFor(colorThemes[themeName]);

      it("checks every pair of the theme", () => {
        expect(pairs.length).toBe(60);
      });

      for (const pair of pairs) {
        it(`${pair.label} is at least ${pair.minimum}:1`, () => {
          const ratio = contrastRatio(pair.foreground, pair.background);
          expect(
            Number(ratio.toFixed(2)),
            `${pair.label} (${pair.foreground} on ${pair.background})`,
          ).toBeGreaterThanOrEqual(pair.minimum);
        });
      }
    });
  }

  it("defines exactly the same names in both themes", () => {
    const names = (colors: ThemeColors): string[] =>
      [
        ...Object.keys(colors),
        ...Object.keys(colors.level).map((k) => `level.${k}`),
        ...Object.keys(colors.grade).map((k) => `grade.${k}`),
        ...Object.entries(colors.status).flatMap(([tone, tokens]) =>
          Object.keys(tokens).map((k) => `status.${tone}.${k}`),
        ),
      ].sort();
    expect(names(colorThemes.light)).toEqual(names(colorThemes.dark));
  });
});
