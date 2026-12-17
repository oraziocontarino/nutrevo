/**
 * The tokens shared by the two implementations: the single source of colours,
 * spacing, radii, typography, shadows, motion and stacking order.
 *
 * Pure TypeScript: no React, no CSS, no React Native. The web consumes them as
 * the CSS variables generated into `src/web/theme.css`; the mobile layer
 * consumes the objects directly inside `StyleSheet.create`.
 */
export {
  borderWidths,
  type BorderWidthKey,
  type BorderWidths,
} from "./borderWidths";
export {
  colorThemes,
  darkColors,
  lightColors,
  type GradeKey,
  type PetColors,
  type PetCoat,
  type Level,
  type StatusColors,
  type StatusTone,
  type ThemeColors,
  type ThemeName,
} from "./colors";
export {
  atLeast,
  breakpointOf,
  breakpoints,
  remOf,
  ROOT_FONT_SIZE,
  type BreakpointKey,
  type Breakpoints,
} from "./breakpoints";
export {
  ICON_NAMES,
  ICON_VIEW_BOX,
  iconPaths,
  type IconName,
} from "./iconPaths";
export { safeArea, type SafeArea, type SafeAreaEdge } from "./safeArea";
export {
  controlSizes,
  type ControlSizeKey,
  type ControlSizes,
} from "./controlSizes";
export { durations, type Durations } from "./durations";
export { focusRing, type FocusRing } from "./focusRing";
export { iconSizes, type IconSizeKey, type IconSizes } from "./iconSizes";
export { radii, type Radii, type RadiusKey } from "./radii";
export {
  shadowElevation,
  shadows,
  type ShadowElevation,
  type Shadows,
} from "./shadows";
export { spacing, type Spacing, type SpacingKey } from "./spacing";
export { touchTargets, type TouchTargets } from "./touchTargets";
export { typography, type Typography } from "./typography";
export { zIndex, type ZIndex } from "./zIndex";
export {
  flattenTokens,
  renderThemeCss,
  GENERATED_HEADER,
  type CssVariable,
} from "./css";

import { borderWidths, type BorderWidths } from "./borderWidths";
import { colorThemes, type ThemeColors, type ThemeName } from "./colors";
import { controlSizes, type ControlSizes } from "./controlSizes";
import { durations, type Durations } from "./durations";
import { focusRing, type FocusRing } from "./focusRing";
import { iconSizes, type IconSizes } from "./iconSizes";
import { radii, type Radii } from "./radii";
import {
  shadowElevation,
  shadows,
  type ShadowElevation,
  type Shadows,
} from "./shadows";
import { spacing, type Spacing } from "./spacing";
import { typography, type Typography } from "./typography";
import { zIndex, type ZIndex } from "./zIndex";

/** One complete theme: the colours that change, plus everything that does not. */
export type Theme = {
  readonly name: ThemeName;
  readonly colors: ThemeColors;
  readonly spacing: Spacing;
  readonly radii: Radii;
  readonly borderWidths: BorderWidths;
  readonly focusRing: FocusRing;
  readonly controlSizes: ControlSizes;
  readonly iconSizes: IconSizes;
  readonly typography: Typography;
  readonly shadows: Shadows;
  readonly shadowElevation: ShadowElevation;
  readonly durations: Durations;
  readonly zIndex: ZIndex;
};

const buildTheme = (name: ThemeName): Theme => ({
  name,
  colors: colorThemes[name],
  spacing,
  radii,
  borderWidths,
  focusRing,
  controlSizes,
  iconSizes,
  typography,
  shadows,
  shadowElevation,
  durations,
  zIndex,
});

export const lightTheme: Theme = buildTheme("light");
export const darkTheme: Theme = buildTheme("dark");

export const themes: Readonly<Record<ThemeName, Theme>> = {
  light: lightTheme,
  dark: darkTheme,
};
export {
  isPetCoat,
  isPetDrawingKey,
  PET_COATS,
  PET_DRAWING_KEYS,
  PET_DRAWING_VIEW_BOX,
  petCoatOf,
  petDrawingOf,
  petDrawings,
  type PetDrawing,
  type PetDrawingKey,
} from "./petDrawings";
