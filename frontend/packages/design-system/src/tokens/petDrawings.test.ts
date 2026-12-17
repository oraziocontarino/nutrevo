/**
 * Il disegno di un animale e il colore del suo pelo.
 *
 * Il contratto (`contracts/src/schemas/pet.ts`) elenca le chiavi dei disegni e i nomi dei
 * colori; il design system non può importarlo, quindi qui il file si **legge come
 * testo**, come fa `parity.test.ts` con gli indici: se un nome entra nel contratto e non
 * qui, o viceversa, questo test diventa rosso lo stesso giorno.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { colorThemes, type ThemeName } from "./colors";
import { PET_DRAWING_KEYS, petDrawings } from "./petDrawings";

const CONTRACT = readFileSync(
  new URL("../../../../../contracts/src/schemas/pet.ts", import.meta.url),
  "utf8",
);

/** The strings of `export const NAME = [ ... ] as const`. */
function listedInContract(name: string): string[] {
  const block = new RegExp(`export const ${name} = \\[([^\\]]*)\\]`).exec(
    CONTRACT,
  )?.[1];
  if (block === undefined) {
    throw new Error(`${name} not found in contracts/src/schemas/pet.ts`);
  }
  return [...block.matchAll(/"([^"]+)"/g)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]],
  );
}

/** WCAG 2.1 contrast ratio of two `#rrggbb` colours (the same formula as `contrast.test.ts`). */
function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string): number => {
    const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
      const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
      return value <= 0.03928
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [a, b] = [luminance(foreground), luminance(background)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const THEMES: readonly ThemeName[] = ["light", "dark"];

describe("the pet drawings", () => {
  it("are exactly the icon keys of the contract", () => {
    expect([...PET_DRAWING_KEYS].sort()).toEqual(
      listedInContract("PET_ICON_KEYS").sort(),
    );
  });

  it.each(PET_DRAWING_KEYS)("%s is drawn, with a body to colour in", (key) => {
    const drawing = petDrawings[key];
    expect(drawing.coat.length).toBeGreaterThan(0);
    for (const path of [...drawing.coat, ...drawing.marks]) {
      expect(path).toMatch(/^M/);
      // Same rule as the icons: nothing a React Native SVG would have to be taught.
      expect(path).not.toMatch(/transform|opacity/);
    }
  });
});

describe("the coat colours", () => {
  it.each(THEMES)(
    "%s: are exactly the coat colours of the contract",
    (theme) => {
      expect(Object.keys(colorThemes[theme].pet.coat).sort()).toEqual(
        listedInContract("PET_COAT_COLORS").sort(),
      );
    },
  );

  it.each(THEMES)("%s: every coat is a six digit hex colour", (theme) => {
    for (const hex of Object.values(colorThemes[theme].pet.coat)) {
      expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  /*
   * The outline is what makes the shape readable, so the outline is what is measured:
   * a white coat on a light page has no contrast of its own, and that is fine because
   * the drawing never relies on it. The ink over the disc is the 3:1 that counts.
   */
  it.each(THEMES)("%s: the outline reads over the disc at 3:1", (theme) => {
    const { ink, disc } = colorThemes[theme].pet;
    expect(contrastRatio(ink, disc)).toBeGreaterThanOrEqual(3);
  });

  it.each(THEMES)("%s: the disc is told apart from its card", (theme) => {
    const colors = colorThemes[theme];
    expect(colors.pet.disc).not.toBe(colors.surfaceRaised);
  });
});
