# `web/` — how to write a component here

`Button.tsx` + `Button.css` is the model. Read those two before writing anything.

**The shape.** One component per file, `PascalCase.tsx`, its `PascalCase.css` next to
it, imported for its side effect at the top. Props are a `type XProps = {...}` with
`readonly` members and a doc comment per non-obvious one; the component is a named
`function`, exported together with its props type from `index.ts`.

**Start from react-aria-components.** Never `<div onClick>`, never a hand written
`tabIndex`, `role` or `aria-*` that RAC already provides. If RAC has the component,
wrap it; if it has only the behaviour, use its hook-backed parts (`FileTrigger`,
`Disclosure`). `Disclosure`, `DisclosurePanel` and `FileTrigger` all exist in 1.23.0.

**Classes.** Block `nv-Button`; element `nv-Button-icon`; modifier
`nv-Button--primary`, one per axis (`--primary` _and_ `--md`, never `--primary-md`).
Pass the string to RAC's `className`. Prefer a class modifier over a `data-*`
attribute on a RAC component: TypeScript rejects unknown `data-*` on a component,
and only accepts it on an intrinsic element such as a `div` or a `span`.

**State attributes come from RAC**, written as attribute selectors on the block:
`[data-focus-visible]` (the only way to draw a focus ring — never `:focus`),
`[data-pressed]`, `[data-disabled]`, `[data-selected]`, `[data-invalid]`,
`[data-expanded]`, `[data-pending]`. `[data-hovered]` goes inside
`@media (hover: hover) and (pointer: fine)`: a touch screen must not get a stuck
hover.

**Values.** Only `var(--nv-…)`, from `theme.css`. Never a hex, a px font size or a
hand written duration. A new value means a new token in `src/tokens/`, then
`npm run tokens:css -w @nutrevo/design-system`. What is already there:

| Group           | Variables                                                                    | For                                                         |
| --------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `borderWidths`  | `--nv-border-width-none\|hairline\|thick`                                    | every border and every meaningful stroke                    |
| `focusRing`     | `--nv-focus-ring-width`, `--nv-focus-ring-offset`                            | the ring; inwards, `calc(-1 * var(--nv-focus-ring-offset))` |
| `controlSizes`  | `--nv-control-size-sm\|md\|lg`                                               | `min-height` of a control, so two of them line up           |
| `iconSizes`     | `--nv-icon-size-xs\|sm\|md\|lg\|xl\|xxl`                                     | glyphs, ticks, chevrons, status dots, the spinner arc       |
| `colors.status` | `--nv-color-status-{info\|success\|warning\|danger}-{surface\|border\|text}` | a quiet tinted panel per tone — the `Alert` palette         |
| `colors.scrim`  | `--nv-color-scrim`                                                           | the dimmer behind a modal; the one token with an alpha      |

The status trios are measured in `tokens/contrast.test.ts` like everything else:
text on the tinted surface at 4.5:1, the outline at 3:1, in both themes.

Only a component's own geometry may stay a literal, with a one-line comment
saying why: the dial of `ScoreGauge`, the track and marker of `ScaleBar`, the
reading width of `Dialog`, the viewfinder of `BarcodeScanner`.

**Props.** Primitives only: `string`, `number`, string-literal unions. No import of
`@nutrevo/contracts`, `@nutrevo/api-client` or `@nutrevo/business-logic` — the lint
rejects all three. Every user-visible string, accessible names included, arrives as
a prop already translated. `exactOptionalPropertyTypes` is on: forward an optional
prop with `{...(x === undefined ? {} : { x })}`, never `x={undefined}`.

**Variants** are a prop with a default in the signature (`variant = "primary"`),
turned into a class. Never a boolean per variant.

**Accessibility.** Every interactive element has an accessible name; state is never
told by colour alone (dot _and_ word, bar _and_ value); a drawing is one
`role="img"` with an `accessibleLabel` written by the app.

## What is left to build, with the props already decided

Same files, same model. `FormField` goes inside the RAC field, as in its doc comment.

| Component        | Props                                                                                                                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TextField`      | `label, value?, defaultValue?, onChange?(v: string), type?: "text" \| "email" \| "password" \| "tel" \| "url", placeholder?, description?, errorMessage?, isRequired?, isDisabled?, isInvalid?, requiredMarker?, autoComplete?`                                          |
| `TextArea`       | as `TextField`, minus `type`, plus `rows?: number`                                                                                                                                                                                                                       |
| `SearchField`    | `label, value?, onChange?(v: string), onSubmit?(v: string), onClear?(), placeholder?, description?, isDisabled?, clearLabel: string`                                                                                                                                     |
| `Select`         | `label, items: { id: string; label: string; isDisabled?: boolean }[], selectedKey?: string \| null, onSelectionChange?(k: string \| null), placeholder?, description?, errorMessage?, isRequired?, isDisabled?, isInvalid?`                                              |
| `Checkbox`       | `label, isSelected?, defaultSelected?, onChange?(v: boolean), isIndeterminate?, isDisabled?, isInvalid?, description?`                                                                                                                                                   |
| `RadioGroup`     | `label, value?, onChange?(v: string), orientation?: "vertical" \| "horizontal", description?, errorMessage?, isRequired?, isDisabled?, children`                                                                                                                         |
| `Radio`          | `value: string, label: string, isDisabled?`                                                                                                                                                                                                                              |
| `Switch`         | `label, isSelected?, onChange?(v: boolean), isDisabled?, labelPosition?: "start" \| "end"`                                                                                                                                                                               |
| `Card`           | `children, as?: "article" \| "section" \| "div", padding?: Size, elevation?: "none" \| "sm" \| "md" \| "lg"`                                                                                                                                                             |
| `Badge`          | `label: string, tone?: "neutral" \| "good" \| "moderate" \| "bad" \| "accent", size?: Size`                                                                                                                                                                              |
| `Tag`            | `label: string, onRemove?(), removeLabel?: string, isDisabled?`                                                                                                                                                                                                          |
| `Spinner`        | `label: string, size?: Size` (the label is the accessible name, visually hidden)                                                                                                                                                                                         |
| `Skeleton`       | `shape?: "text" \| "block" \| "circle", lines?: number, label: string` (`aria-busy`)                                                                                                                                                                                     |
| `EmptyState`     | `title: string, description?: string, icon?: ReactNode, action?: ReactNode`                                                                                                                                                                                              |
| `Alert`          | `tone: "info" \| "success" \| "warning" \| "error", title: string, description?: string, icon?: ReactNode, onDismiss?(), dismissLabel?: string`                                                                                                                          |
| `Tabs`           | `label: string, items: { id: string; label: string; content: ReactNode }[], selectedKey?: string, onSelectionChange?(k: string)`                                                                                                                                         |
| `ListBox`        | `label: string, selectionMode?: "none" \| "single" \| "multiple", selectedKeys?: string[], onSelectionChange?(k: string[]), emptyLabel: string, children`                                                                                                                |
| `ListBoxItem`    | `id: string, textValue: string, children, isDisabled?`                                                                                                                                                                                                                   |
| `IngredientList` | `items: { id: string; name: string; percentage?: number \| null; flag?: "positive" \| "neutral" \| "warning"; flagLabel?: string }[], emptyLabel: string, ordered?: boolean` (`ordered` defaults to `true`: the recipe is an ordered list, and the order is information) |
| `RankingRow`     | `position: number, name: string, brand: string, score: number, grade: Grade, bandLabel: string, imageUrl?: string, onPress?()` (reuse `ScoreGauge size="sm"`)                                                                                                            |

`Grade`, `Level`, `Direction`, `AdditiveRisk` and `Size` come from `./types`;
`ListBoxSelection` and its two pure converters come from `./listBoxSelection`.

## The shell

The pieces a responsive layout is built from. They were added so that a narrow
window could stop being a squashed sidebar: a drawer, a bottom tab bar, a sheet.

| Component    | Props                                                                                                                                                                                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppBar`     | `start?: ReactNode, title?: ReactNode, end?: ReactNode, isSticky?: boolean` (default `true`; reserves `env(safe-area-inset-top)`)                                                                                      |
| `Drawer`     | `title: string, isOpen: boolean, onOpenChange(v: boolean), side?: "start" \| "end", isDismissable?: boolean, headerEnd?: ReactNode, children` — `Modal` + `Dialog`, animated from `[data-entering]`/`[data-exiting]`  |
| `Sheet`      | `title: string, isOpen, onOpenChange(v), isDismissable?, children, footer?: ReactNode` — the same build, rising from the bottom, body scrolling inside `max-height`                                                    |
| `TabBar`     | `label: string, items: { key, label, icon: IconName, href? }[], selectedKey?: string, onSelect?(key), renderItem?(p: TabBarItemRenderProps)` — `renderItem` is how react-router's `NavLink` gets in without a dependency |
| `Menu`       | `trigger: ReactNode (a RAC button), items: { key, label, icon?, isDestructive?, isDisabled? }[], onAction(key), placement?: "bottom start" \| "bottom end" \| "top start" \| "top end"` — **no `label`**: `MenuTrigger` names the menu after its trigger with `aria-labelledby`, which outranks `aria-label`, so the trigger must carry a name worth hearing |
| `IconButton` | `label: string` (**required**: it is `aria-label`, and `aria-label` is taken off the accepted props), `icon: IconName, variant?, size?`, plus RAC `Button` props                                                        |
| `Icon`       | `name: IconName, size?: Size` — a closed set of seventeen glyphs from `tokens/iconPaths.ts`, `currentColor`, always `aria-hidden`                                                                                        |
| `FilterChip` | `label: string, isSelected: boolean, onChange(v: boolean), count?: number, isDisabled?` — on `ToggleButton`; selected shows a tick and a full border, never colour alone                                               |
| `ChipGroup`  | `label: string, children` — `role="group"`, scrolls sideways with `scroll-snap`, scrollbar hidden, no `tabindex`: the chips are buttons, so the keyboard already reaches them                                          |
| `Avatar`     | `initials: string, label?: string, size?: Size` — without `label` the circle is `aria-hidden`, which is right next to the name written in full                                                                         |
| `Divider`    | `orientation?: "horizontal" \| "vertical"` — RAC's `Separator`                                                                                                                                                        |

Two tokens arrived with them. `safeArea` generates `--nv-safe-area-{top,right,bottom,left}`,
each with its `, 0px` fallback, and `env()` resolves where the variable is used, so
they work. `breakpoints` generates `--nv-breakpoint-{sm,md,lg,xl}` **as documentation
only**: a `@media` cannot read a custom property and drops the whole block in silence,
so a query writes the number out, in rem, with the token named in a comment above it.
