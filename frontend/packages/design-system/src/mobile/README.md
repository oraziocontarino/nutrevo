# `mobile/` — the contract the React Native implementation must honour

Nothing is implemented here yet: React Native arrives with the mobile wave. What is
decided already is the **surface**, so the two platforms stay recognisable.

**The rule.** Same file names (`PascalCase.tsx`), same component names, same prop
names as `web/`. `<Button variant="primary" isDisabled onPress={…}>` is written
identically on both sides. A difference that the platform does not force is a bug.

**Tokens.** No colour, size or duration written by hand. `useTheme()` (from
`mobile/ThemeProvider.tsx`, still to be written) returns the active `Theme` from
`../tokens`; what does not depend on the theme (`spacing`, `radii`, `borderWidths`,
`focusRing`, `controlSizes`, `iconSizes`, `typography`, `durations`) goes straight
into `StyleSheet.create`. There is no `theme.css` here: the tokens are already
numbers and strings React Native understands — that is why `spacing`, `radii` and
`typography.size` are numbers and not `"12px"`.

Four of those groups exist precisely because React Native cannot do what the web
was doing, and both platforms must land on the same pixels:

- `controlSizes.sm|md|lg` — the `minHeight` of `Button`, `TextField`, `TextArea`,
  `SearchField` and `Select`. A button and a field side by side are the same
  height because they read the same number, not because two paddings agree.
- `iconSizes.xs…xxl` — every square glyph: tick, chevron, status dot, spinner
  arc. React Native has no `em`, so an icon sized from a font size is not even
  expressible here; this is the ladder both sides use.
- `borderWidths.hairline|thick` — `borderWidth` in a `StyleSheet`.
- `focusRing.width` / `focusRing.offset` — only where a hardware keyboard gives
  focus; see the table above.

**Status tones.** `colors.status[tone]` (`info`, `success`, `warning`, `danger`)
is the trio `{ surface, border, text }` the `Alert` is painted with: a quiet
tinted panel, not a coloured outline on a neutral card. Both themes are measured
in `tokens/contrast.test.ts`, so the mobile `Alert` inherits the same guarantee.
`colors.scrim` is the dimmer behind the bottom sheet.

**Shadows.** Use `shadowElevation` (numbers), not `shadows` (CSS strings).

## The differences the platform forces

| Difference                          | Why                                                                                                                                                        |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| no `[data-hovered]`                 | there is no pointer: the hover branch of the web CSS simply has no twin                                                                                    |
| state comes from render props       | RN has no attribute selectors: `Pressable` gives `({ pressed })`, and the style is a function of it                                                        |
| focus ring                          | drawn only when hardware-keyboard focus exists; on a phone it is usually absent                                                                            |
| `Dialog` is a bottom sheet          | a centred dialog above the keyboard is unusable on a phone. Same props, different presentation                                                             |
| `BarcodeScanner` uses `expo-camera` | `BarcodeDetector` is a browser API. Same props; no picture-upload fallback, because the camera is always available                                         |
| `FormField` wires ids by hand       | there is no RAC field context: the component passes `accessibilityLabel`, `accessibilityHint` and `accessibilityState={{ invalid }}` to the control itself |
| text is `<Text>`                    | every string must be wrapped; a bare string in a `<View>` crashes                                                                                          |

## The signatures to implement

Identical to `web/`, prop for prop, except where the table above says otherwise.

| Component        | Props                                                                                                                                                                                                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`         | `variant?: "primary" \| "secondary" \| "ghost" \| "danger", size?: "sm" \| "md" \| "lg", isPending?, isDisabled?, onPress?(), children`                                                                                                                                       |
| `FormField`      | `label, description?, errorMessage?, requiredMarker?, requiredMarkerLabel?, children`                                                                                                                                                                                         |
| `Dialog`         | `heading, isOpen, onOpenChange(v: boolean), isDismissable?, children, footer?` — a bottom sheet                                                                                                                                                                               |
| `ScoreGauge`     | `score: number, grade: "A".."E", bandLabel: string, accessibleLabel: string, size?: "sm" \| "md" \| "lg"` — the dial is an `react-native-svg` arc instead of a `conic-gradient`                                                                                               |
| `ScaleBar`       | `min, max, openEnded: boolean, bands: { from: number; to: number \| null; level: "good" \| "moderate" \| "bad" }[], value: number, unit?, ticks?: number[], accessibleLabel: string` — `accessibilityRole="image"`                                                            |
| `CriterionRow`   | `label, subtitle?, valueLabel, level, levelLabel, direction, icon?, scale?, isExpanded?, defaultExpanded?, onExpandedChange?(v: boolean)` — expansion is local state plus `LayoutAnimation`, with `accessibilityState={{ expanded }}`                                         |
| `AdditiveCard`   | `code, name, description, categoryLabel, risk: "none" \| "limited" \| "moderate" \| "high", riskLabel, openLabel, onOpen?()`                                                                                                                                                  |
| `BarcodeScanner` | `onDetected(barcode: string), onError(e: Error), isActive: boolean, videoLabel: string, uploadLabel: string` — `uploadLabel` is accepted and ignored, so the prop stays identical; the camera permission is asked for only when `isActive` turns true and released on unmount |

The rest of the inventory (`TextField`, `TextArea`, `SearchField`, `Select`,
`Checkbox`, `RadioGroup` + `Radio`, `Switch`, `Card`, `Badge`, `Tag`, `Spinner`,
`Skeleton`, `EmptyState`, `Alert`, `Tabs`, `ListBox` + `ListBoxItem`,
`IngredientList`, `RankingRow`) keeps exactly the props listed in
`../web/README.md`, including the three that changed with the tokens:

- `Alert` takes `onDismiss` and `dismissLabel` **together or not at all**.
- `ListBox` speaks `ListBoxSelection` (`{ type: "all" } | { type: "keys"; keys }`),
  from `../web/listBoxSelection` — the type is platform free. "Select all" is a
  hardware-keyboard shortcut, so on a phone it rarely fires, but the prop shape
  stays identical.
- `RankingRow` takes `scoreAccessibleLabel: string`: the gauge's whole sentence,
  written by the app. Neither platform joins score, grade and band itself.

## The shell, and the two components that are not here

`AppBar`, `TabBar`, `IconButton`, `Icon`, `FilterChip`, `ChipGroup`, `Sheet`,
`Avatar` and `Divider` keep the props listed under "The shell" in
`../web/README.md`, with three platform differences:

- `AppBar`, `TabBar` and `Sheet` take `safeAreaInset?: number`. React Native has
  no `env(safe-area-inset-*)` and `SafeAreaView` is deprecated in 0.88, so the
  inset comes from the application, which owns the safe-area provider.
- `Icon` takes `color?: string`, defaulting to the body colour of the theme:
  there is no `currentColor` here, and no colour inheritance.
- `TabBar`'s `renderItem` is given a `style` where the web gives a `className`.

**`Drawer` and `Menu` have no twin here, and that is a decision.** On a phone the
primary navigation is the `TabBar`; a drawer stacked over a tab bar gives two
answers to "where am I", which is what makes an application feel confused. A
dropdown anchored to a point is a pointer idea — the same choices reach a thumb
as a `Sheet`. Both are written down in `parity.test.ts`, which turns red if
somebody quietly adds one.
