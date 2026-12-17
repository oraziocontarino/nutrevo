/**
 * Colour tokens: two themes, `light` and `dark`, over exactly the same names.
 * No name exists in one theme only — otherwise the contrast breaks in the other.
 *
 * Names are semantic (`surface`, `textMuted`, `level.good`), never literal
 * (`green500`): whoever reads a component understands what the value is for.
 *
 * Every pair here is checked by `contrast.test.ts` (4.5:1 for text, 3:1 for
 * graphic elements). If a colour fails, the colour changes, never the threshold.
 */

export type ThemeName = "light" | "dark";

/** The verbal scale of an evaluated criterion. Never a domain import. */
export type Level = "good" | "moderate" | "bad";

/** The five grades of the overall score, lowercased for the token path. */
export type GradeKey = "a" | "b" | "c" | "d" | "e";

/** The four tones of a status message: `Alert`, and anything that echoes it. */
export type StatusTone = "info" | "success" | "warning" | "danger";

/**
 * One status tone, as the three values a quiet panel needs: a tinted
 * background, an outline that reads at 3:1 over it, and a text colour that
 * reads at 4.5:1 over it. The default `text` and `textMuted` are checked over
 * `surface` too, so a title may stay in the ordinary body colour.
 */
export type StatusColors = {
  readonly surface: string;
  readonly border: string;
  readonly text: string;
};

/** The coat colours of a pet's drawing, named as the contract names them. */
export type PetCoat = "black" | "white" | "grey" | "brown" | "ginger" | "cream";

/**
 * What a pet's drawing is painted with. `coat` is the fill, never measured: the
 * outline (`ink`) over the `disc` is what must read at 3:1, and the name of the animal
 * is always written beside the drawing.
 */
export type PetColors = {
  readonly disc: string;
  readonly ink: string;
  readonly coat: Readonly<Record<PetCoat, string>>;
};

export type ThemeColors = {
  /** The page background. */
  readonly surface: string;
  /** A card lifted off the page. */
  readonly surfaceRaised: string;
  /** A well: an inset area, the track of a bar. */
  readonly surfaceSunken: string;
  /** The inverse of `surface`: tooltips, toasts, the scanner overlay. */
  readonly surfaceInverted: string;

  /** Body text, on any of the three surfaces. */
  readonly text: string;
  /** Secondary text: still 4.5:1, it is text. */
  readonly textMuted: string;
  /** Text over `surfaceInverted`, `accent` and `danger`. */
  readonly textInverted: string;

  /** Decorative separator: not load bearing, not contrast checked. */
  readonly border: string;
  /** The outline of an input or of a checkbox: 3:1, it carries meaning. */
  readonly borderStrong: string;

  /** The primary action. */
  readonly accent: string;
  /** The primary action while pressed. */
  readonly accentPressed: string;
  /** The destructive action. */
  readonly danger: string;
  /** The destructive action while pressed. */
  readonly dangerPressed: string;

  /** The keyboard focus ring — only ever drawn from `[data-focus-visible]`. */
  readonly focusRing: string;
  /** The gap between the control and its focus ring. */
  readonly focusRingOffset: string;

  /**
   * The dimmer behind a modal. The only token with an alpha channel, because
   * what is behind it must stay half visible. Decorative: not contrast checked.
   */
  readonly scrim: string;

  /** Strokes and text over the camera picture: it sits on a photograph, not on a surface, so it stays white in both themes. */
  readonly onCamera: string;
  /** The veil around the scanner window: it sits on a photograph, not on a surface, so it does not follow the theme. */
  readonly cameraVeil: string;

  /** The semantic scale of an evaluation: dot, bar band, criterion row. */
  readonly level: Readonly<Record<Level, string>>;
  /** The five grade colours: the visual heart of the application. */
  readonly grade: Readonly<Record<GradeKey, string>>;
  /** The quiet tones of a status message: surface, border and text per tone. */
  readonly status: Readonly<Record<StatusTone, StatusColors>>;
  /** The drawing of a pet: the disc behind it, its outline and the coat colours. */
  readonly pet: PetColors;
};

export const lightColors: ThemeColors = {
  surface: "#fbfcfb",
  surfaceRaised: "#ffffff",
  surfaceSunken: "#edf1ef",
  surfaceInverted: "#16211c",

  text: "#16211c",
  textMuted: "#4f5b56",
  textInverted: "#ffffff",

  border: "#d7deda",
  borderStrong: "#7a8882",

  accent: "#1f6b4a",
  accentPressed: "#16523a",
  danger: "#a32318",
  dangerPressed: "#85190f",

  focusRing: "#1a6fd4",
  focusRingOffset: "#fbfcfb",

  scrim: "#0a141080",

  onCamera: "#ffffff",
  cameraVeil: "#0a141080",

  level: {
    good: "#1f7a4c",
    moderate: "#8a5a00",
    bad: "#b3261e",
  },
  grade: {
    a: "#1b7a3e",
    b: "#4f7a16",
    c: "#8a6100",
    d: "#b4551b",
    e: "#b3261e",
  },
  status: {
    info: { surface: "#eaf2ee", border: "#1f6b4a", text: "#16523a" },
    success: { surface: "#e7f4ec", border: "#1f7a4c", text: "#14603a" },
    warning: { surface: "#fbf0dc", border: "#8a5a00", text: "#6e4700" },
    danger: { surface: "#fbeceb", border: "#b3261e", text: "#8f1e17" },
  },
  pet: {
    disc: "#dfe8e3",
    ink: "#16211c",
    coat: {
      black: "#2b2f2d",
      white: "#ffffff",
      grey: "#9aa5a0",
      brown: "#8a5a36",
      ginger: "#e08a2e",
      cream: "#f1e2bf",
    },
  },
};

export const darkColors: ThemeColors = {
  surface: "#121816",
  surfaceRaised: "#1b2320",
  surfaceSunken: "#0c110f",
  surfaceInverted: "#e8efeb",

  text: "#e8efeb",
  textMuted: "#a9b6b0",
  textInverted: "#0c110f",

  border: "#2c3835",
  borderStrong: "#7e8f89",

  accent: "#5fd29a",
  accentPressed: "#8ae3b8",
  danger: "#ff9b8f",
  dangerPressed: "#ffbdb4",

  focusRing: "#7fb8ff",
  focusRingOffset: "#121816",

  scrim: "#000000a6",

  onCamera: "#ffffff",
  cameraVeil: "#0a141080",

  level: {
    good: "#5fd29a",
    moderate: "#e5b35c",
    bad: "#ff8e82",
  },
  grade: {
    a: "#57d08f",
    b: "#9bd35c",
    c: "#e8c05a",
    d: "#f3975a",
    e: "#ff8e82",
  },
  status: {
    info: { surface: "#14241d", border: "#5fd29a", text: "#8fe2b8" },
    success: { surface: "#13251c", border: "#5fd29a", text: "#8fe2b8" },
    warning: { surface: "#27200f", border: "#e5b35c", text: "#efcb8e" },
    danger: { surface: "#2a1715", border: "#ff8e82", text: "#ffb0a6" },
  },
  pet: {
    disc: "#2a3531",
    ink: "#e8efeb",
    coat: {
      black: "#1c211f",
      white: "#f4f6f5",
      grey: "#8b9791",
      brown: "#8a5a36",
      ginger: "#e08a2e",
      cream: "#e6d5ad",
    },
  },
};

export const colorThemes: Readonly<Record<ThemeName, ThemeColors>> = {
  light: lightColors,
  dark: darkColors,
};
