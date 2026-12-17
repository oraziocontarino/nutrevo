/**
 * The drawings of the pets, as SVG path data shared by the two platforms.
 *
 * A pet's icon is a **key** plus a **coat colour** (see `contracts/src/schemas/pet.ts`):
 * the key picks one of these drawings, the colour paints the `coat` shapes. The day the
 * catalogue of breed drawings arrives — one per breed, each with an editable coat — it
 * is more entries in this table with the same two layers, and no document changes.
 *
 * Unlike the glyphs of `iconPaths.ts`, which are strokes in `currentColor`, a pet is a
 * **filled** silhouette: `coat` shapes take the colour of the coat and are outlined with
 * the theme's `pet.ink`; `marks` are the features (nose, mouth) drawn in ink alone. The
 * rest of the rules are the same, because the same two components draw them:
 *   - a 48×48 viewBox;
 *   - no transform, no opacity, no gradient.
 *
 * What has to be readable is the **outline** over the disc behind it (3:1, measured in
 * `petDrawings.test.ts`); the coat colour is information, never the only one — the name
 * of the animal is always written next to the drawing.
 */

import { lightColors, type PetCoat } from "./colors";

export const PET_DRAWING_KEYS = ["dog_1", "cat_1", "paw_1"] as const;

export type PetDrawingKey = (typeof PET_DRAWING_KEYS)[number];

export const PET_DRAWING_VIEW_BOX = 48;

export type PetDrawing = {
  /** The shapes painted with the coat colour, back to front. */
  readonly coat: readonly string[];
  /** Strokes in ink, over the coat. */
  readonly marks: readonly string[];
};

/** A circle as a path: the arcs a React Native SVG draws like a browser does. */
const circle = (cx: number, cy: number, r: number): string =>
  `M${String(cx - r)} ${String(cy)}a${String(r)} ${String(r)} 0 1 0 ${String(2 * r)} 0a${String(r)} ${String(r)} 0 1 0 ${String(-2 * r)} 0z`;

export const petDrawings: Readonly<Record<PetDrawingKey, PetDrawing>> = {
  // A dog: the head, two floppy ears, the muzzle.
  dog_1: {
    coat: [
      "M16 12c2-2 14-2 16 0 3 3 4 8 4 14 0 8-5 14-12 14S12 34 12 26c0-6 1-11 4-14z",
      "M15 13C9 11 6 16 7 24c.5 4 4 5 6 2l3-9z",
      "M33 13c6-2 9 3 8 11-.5 4-4 5-6 2l-3-9z",
      "M18 28c0-3 12-3 12 0 0 4-3 7-6 7s-6-3-6-7z",
    ],
    marks: ["M22 28.5h4L24 31z", "M24 31v2.5"],
  },
  // A cat: the head with its two pointed ears.
  cat_1: {
    coat: [
      "M9 21V8l9 6.5a17 17 0 0 1 12 0L39 8v13c0 10-6.5 17-15 17S9 31 9 21z",
    ],
    marks: [
      "M22 27h4l-2 2.5z",
      "M24 29.5v2a3 3 0 0 1-3 2",
      "M24 31.5a3 3 0 0 0 3 2",
    ],
  },
  // A paw: the pad and four toes. For an animal that is neither of the two yet.
  paw_1: {
    coat: [
      "M24 24c-6 0-11 5-11 9 0 3 2 5 5 5 2 0 4-1 6-1s4 1 6 1c3 0 5-2 5-5 0-4-5-9-11-9z",
      circle(11, 22, 3.2),
      circle(18, 14, 3.4),
      circle(30, 14, 3.4),
      circle(37, 22, 3.2),
    ],
    marks: [],
  },
};

/** Whether a string is the key of a drawing we have. */
export function isPetDrawingKey(key: string): key is PetDrawingKey {
  return PET_DRAWING_KEYS.some((known) => known === key);
}

/**
 * The drawing for a key the application hands over as a plain string.
 *
 * An unknown key draws the paw: a document written by a newer version of the app, with
 * a drawing this one does not have, must show *something* instead of a blank.
 */
export function petDrawingOf(key: string): PetDrawing {
  return isPetDrawingKey(key) ? petDrawings[key] : petDrawings.paw_1;
}

/** The coats, from the light theme (both themes name the same ones). */
export const PET_COATS: readonly PetCoat[] = Object.keys(
  lightColors.pet.coat,
).filter((name): name is PetCoat => name in lightColors.pet.coat);

/** Whether a string is the name of a coat. */
export function isPetCoat(coat: string): coat is PetCoat {
  return PET_COATS.some((known) => known === coat);
}

/** The coat for a name the application hands over as a plain string; brown when unknown. */
export function petCoatOf(coat: string): PetCoat {
  return isPetCoat(coat) ? coat : "brown";
}
