/**
 * The minimum height of an interactive control, in device independent pixels.
 *
 * One ladder for every control that can stand next to another one: `Button`,
 * `TextField`, `TextArea`, `SearchField` and `Select`. A button and a text field
 * side by side line up because they read the same token, not because two
 * paddings happen to add up to the same number.
 *
 * `md` is the default of a control that has no size prop.
 */
export const controlSizes = {
  sm: 32,
  md: 40,
  lg: 48,
} as const;

export type ControlSizes = typeof controlSizes;
export type ControlSizeKey = keyof ControlSizes;
