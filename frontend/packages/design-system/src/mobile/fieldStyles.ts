/**
 * The geometry every text control shares: `TextField`, `TextArea`,
 * `SearchField` and the trigger of `Select` line up because they read the same
 * `controlSizes` token, not because four paddings happen to agree.
 *
 * Colours are not here: they change with the theme and are applied inline.
 *
 * Internal: not exported from `index.ts`.
 */
import { StyleSheet } from "react-native";
import { controlSizes, radii, spacing, typography } from "../tokens";

export const fieldStyles = StyleSheet.create({
  control: {
    minHeight: controlSizes.md,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
  },
  multiline: {
    textAlignVertical: "top",
  },
});
