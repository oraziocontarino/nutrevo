/**
 * The four insets of a screen with a notch, a home indicator or rounded
 * corners, each with its fallback to zero.
 *
 * Web: these are `env()` expressions, and they are generated into theme.css as
 * `--nv-safe-area-top` and friends. `env()` is resolved where the variable is
 * used, so `padding-top: var(--nv-safe-area-top)` works and is zero everywhere
 * that has no notch. Written here once so nobody writes the fallback by hand —
 * `env(safe-area-inset-top)` without `, 0px` makes the whole declaration
 * invalid on a browser that does not know it.
 *
 * Mobile: React Native has no `env()`, and `SafeAreaView` is deprecated in
 * 0.88. The inset is the application's to know (it owns the safe-area
 * provider); `AppBar`, `TabBar` and `Sheet` take it as a `safeAreaInset`
 * number prop and default it to 0. That is why this object is strings: it is
 * the web half of the pair, and the comment above is the mobile half.
 */
export const safeArea = {
  top: "env(safe-area-inset-top, 0px)",
  right: "env(safe-area-inset-right, 0px)",
  bottom: "env(safe-area-inset-bottom, 0px)",
  left: "env(safe-area-inset-left, 0px)",
} as const;

export type SafeArea = typeof safeArea;
export type SafeAreaEdge = keyof SafeArea;
