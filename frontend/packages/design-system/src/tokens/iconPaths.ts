/**
 * The closed set of glyphs the two `Icon` components draw: a name, and the SVG
 * path data behind it.
 *
 * Why here and not in `web/` or `mobile/`: both platforms draw the very same
 * geometry — the web as an inline `<svg>`, React Native as `react-native-svg` —
 * and `web/` must never import `mobile/` nor the other way round. What the two
 * share lives in `tokens/`, and path data is pure TypeScript: no React, no CSS,
 * no React Native. (It is not emitted into theme.css: a `d` attribute is not a
 * custom property.)
 *
 * Why no icon library: a handful of glyphs are a few hundred bytes of strings.
 * A dependency that ships ten thousand icons so that we may use seventeen is
 * weight the reader downloads.
 *
 * The rules every glyph here obeys, so that one <svg> wrapper fits them all:
 *   - a 24×24 viewBox;
 *   - stroke only, never fill: the wrapper sets `currentColor`, a width of 2,
 *     round caps and round joins, so a glyph inherits the colour of its text;
 *   - no transform, no opacity, no gradient: nothing React Native's SVG would
 *     have to be taught separately.
 *
 * A glyph is a drawing and is never read out: both `Icon`s hide it from the
 * accessibility tree, and the control around it carries the name.
 */

/** Every glyph, in the order they are declared. The set is deliberately closed. */
export const ICON_NAMES = [
  "menu",
  "close",
  "search",
  "scan",
  "ranking",
  "history",
  "alternatives",
  "heart",
  "settings",
  "user",
  "filter",
  "chevronDown",
  "check",
  "sun",
  "moon",
  "login",
  "logout",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

/** The side of the square every path is drawn inside. */
export const ICON_VIEW_BOX = 24;

/** One glyph is one or more sub-paths; each is a `d` attribute of its own. */
export const iconPaths: Readonly<Record<IconName, readonly string[]>> = {
  menu: ["M3 6h18", "M3 12h18", "M3 18h18"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  search: ["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z", "M16.2 16.2L21 21"],
  // A barcode between the four corners of a viewfinder.
  scan: [
    "M3 8V5a2 2 0 0 1 2-2h3",
    "M16 3h3a2 2 0 0 1 2 2v3",
    "M21 16v3a2 2 0 0 1-2 2h-3",
    "M8 21H5a2 2 0 0 1-2-2v-3",
    "M7 8v8",
    "M12 8v8",
    "M17 8v8",
  ],
  // A trophy: the cup, its two handles, the stem and the base.
  ranking: [
    "M8 4h8v5a4 4 0 0 1-8 0V4z",
    "M8 6H5v1a3 3 0 0 0 3 3",
    "M16 6h3v1a3 3 0 0 1-3 3",
    "M12 13v4",
    "M9 20h6",
  ],
  // A clock: the dial and the two hands.
  history: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "M12 7v5l3 2"],
  // Two crossing arrows: the usual sign for "something else instead".
  alternatives: [
    "M4 7h3l10 10h3",
    "M4 17h3l2.5-2.5",
    "M14.5 9.5L17 7h3",
    "M17 4l3 3-3 3",
    "M17 14l3 3-3 3",
  ],
  heart: [
    "M12 20.3l-1.1-1C6 14.9 3 12.2 3 8.9 3 6.2 5.1 4 7.8 4c1.5 0 3 .7 4.2 2 1.2-1.3 2.7-2 4.2-2C18.9 4 21 6.2 21 8.9c0 3.3-3 6-7.9 10.4l-1.1 1z",
  ],
  // A gear: the hub, and the ring of teeth around it.
  settings: [
    "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    "M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.4 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.4-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.4-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3 1.6 1.6 0 0 0 1-1.4V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.4 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.4 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.4 1z",
  ],
  user: [
    "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    "M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
  ],
  filter: ["M3 5h18l-7 8v6l-4 2v-8z"],
  chevronDown: ["M6 9l6 6 6-6"],
  check: ["M4 12.5l5 5L20 6.5"],
  // A sun: the disc and eight rays.
  sun: [
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
    "M12 2v2",
    "M12 20v2",
    "M4.9 4.9l1.4 1.4",
    "M17.7 17.7l1.4 1.4",
    "M2 12h2",
    "M20 12h2",
    "M4.9 19.1l1.4-1.4",
    "M17.7 6.3l1.4-1.4",
  ],
  moon: ["M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"],
  /*
   * A door with an arrow through it, twice. `login` is the exact mirror of
   * `logout` across the middle of the square (x becomes 24-x, every arc sweep
   * flipped): the door is on the left and the arrow leaves it pointing left,
   * where `logout` has the door on the right and the arrow pointing right.
   *
   * Mirroring rather than inventing a second shape is the point. Signing in and
   * signing out are one pair, and a pair is recognised by the fact that the two
   * halves are the same drawing turned round; two unrelated glyphs would have to
   * be learned one at a time. It also keeps the two apart from `user`, which is
   * what the fourth and fifth entries of the navigation used to share.
   */
  login: [
    "M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3",
    "M14 17l-5-5 5-5",
    "M9 12H21",
  ],
  logout: [
    "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3",
    "M10 17l5-5-5-5",
    "M15 12H3",
  ],
};
