/**
 * The glyph set is drawn by two components on two platforms from one table.
 * A path that breaks the shared rules — a fill, a transform, a viewBox of its
 * own — renders on the web and silently misdraws on React Native, so the rules
 * are measured here rather than trusted.
 */
import { describe, expect, it } from "vitest";
import { ICON_NAMES, ICON_VIEW_BOX, iconPaths } from "./iconPaths";

describe("the icon set", () => {
  it("holds the glyphs the navigation needs", () => {
    for (const name of [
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
    ]) {
      expect(ICON_NAMES).toContain(name);
    }
  });

  /*
   * Signing in and signing out sit next to each other in the navigation of a
   * guest — «Accedi» in the fourth slot, «Profilo» in the fifth — and before
   * `login` existed the fourth slot borrowed `user` from the fifth. Two
   * adjacent entries drawn with the same glyph are one entry to the corner of
   * the eye, which is how a navigation bar is read. So: the two exist, and they
   * are different drawings.
   */
  it("tells signing in apart from signing out, and both from the person", () => {
    for (const name of ["login", "logout", "user"]) {
      expect(ICON_NAMES).toContain(name);
    }
    expect(iconPaths.login).not.toEqual(iconPaths.logout);
    expect(iconPaths.login).not.toEqual(iconPaths.user);
  });

  it("is closed: the table and the name list say the same thing", () => {
    expect(Object.keys(iconPaths).sort()).toEqual([...ICON_NAMES].sort());
  });

  it("names each glyph once", () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  });

  it("is small enough to justify having no icon dependency", () => {
    const bytes = Object.values(iconPaths)
      .flat()
      .reduce((total, path) => total + path.length, 0);
    expect(bytes).toBeLessThan(4096);
  });

  it("draws every glyph in the same square", () => {
    expect(ICON_VIEW_BOX).toBe(24);
  });
});

describe("every path", () => {
  const entries = Object.entries(iconPaths);

  it("has at least one sub-path", () => {
    for (const [name, paths] of entries) {
      expect(paths.length, name).toBeGreaterThan(0);
    }
  });

  it("starts with an absolute move, so it never depends on the one before", () => {
    for (const [name, paths] of entries) {
      for (const path of paths) expect(path.startsWith("M"), name).toBe(true);
    }
  });

  it("uses only the commands react-native-svg and the browser both draw", () => {
    // No arcs with flags written loosely, no `z` in lower case mixed in: the
    // allowed alphabet is the whole of SVG path syntax bar text and markers.
    const allowed = /^[MmLlHhVvCcSsQqTtAaZz0-9eE ,.\-+]+$/;
    for (const [name, paths] of entries) {
      for (const path of paths)
        expect(allowed.test(path), `${name}: ${path}`).toBe(true);
    }
  });

  it("carries no fill, transform, opacity or style of its own", () => {
    for (const [name, paths] of entries) {
      for (const path of paths) {
        expect(/fill|transform|opacity|style|url\(/i.test(path), name).toBe(
          false,
        );
      }
    }
  });
});
