/**
 * The mobile components, built on React Native.
 *
 * The theme is put in place once by the application:
 *   <ThemeProvider><App /></ThemeProvider>
 * There is no stylesheet to import: React Native has no CSS, so the tokens
 * travel through context and `useTheme()` instead of through `theme.css`.
 *
 * This list is held to the web one by `parity.test.ts`: the same names, bar
 * the handful of exceptions that file declares out loud.
 *
 * How to add one: see README.md next to this file.
 */
export const DESIGN_SYSTEM_MOBILE_VERSION = "0.0.0";

export { ThemeProvider, type ThemeProviderProps } from "./ThemeProvider";
export { useTheme } from "./themeContext";

export { AdditiveCard, type AdditiveCardProps } from "./AdditiveCard";
export {
  BarcodeScanner,
  type BarcodeScannerProps,
  type CapturedPicture,
  type ScannedFrame,
} from "./BarcodeScanner";
export { CAPTURE_DETAIL_SIDE } from "../scannerContract";
export {
  Button,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
} from "./Button";
export { CriterionRow, type CriterionRowProps } from "./CriterionRow";
export { ConfirmDialog, type ConfirmDialogProps } from "./ConfirmDialog";
export { Dialog, type DialogProps } from "./Dialog";
export { FormField, type FormFieldProps } from "./FormField";
export { ScaleBar, type ScaleBand, type ScaleBarProps } from "./ScaleBar";
export {
  ScanDiagnosticsPanel,
  type ScanDiagnosticsPanelProps,
  type ScanDiagnosticsRow,
} from "./ScanDiagnosticsPanel";
export {
  ScoreDelta,
  type ScoreDeltaProps,
  type ScoreDeltaSide,
} from "./ScoreDelta";
export { ScoreGauge, type ScoreGaugeProps } from "./ScoreGauge";
export {
  Alert,
  type AlertDismissProps,
  type AlertProps,
  type AlertTone,
} from "./Alert";
export { Badge, type BadgeProps, type BadgeTone } from "./Badge";
export { Card, type CardProps } from "./Card";
export { Checkbox, type CheckboxProps } from "./Checkbox";
export { EmptyState, type EmptyStateProps } from "./EmptyState";
export {
  IngredientList,
  type IngredientFlag,
  type IngredientListItem,
  type IngredientListProps,
} from "./IngredientList";
export { ListBox, type ListBoxProps } from "./ListBox";
/**
 * The selection union is shared with the web, deliberately: "select all" must
 * mean the same thing on both platforms. It is a type, erased at build time,
 * so nothing of react-aria reaches the bundle. Its two converters stay on the
 * web side — they translate react-aria's `Selection`, which does not exist
 * here.
 */
export type { ListBoxSelection } from "../web/listBoxSelection";
export { ListBoxItem, type ListBoxItemProps } from "./ListBoxItem";
export { Radio, type RadioProps } from "./Radio";
export { RadioGroup, type RadioGroupProps } from "./RadioGroup";
export { RankingRow, type RankingRowProps } from "./RankingRow";
export { SearchField, type SearchFieldProps } from "./SearchField";
export { Select, type SelectItem, type SelectProps } from "./Select";
export { Skeleton, type SkeletonProps } from "./Skeleton";
export { Spinner, type SpinnerProps } from "./Spinner";
export { Switch, type SwitchProps } from "./Switch";
export { Tabs, type TabItem, type TabsProps } from "./Tabs";
export { Tag, type TagProps } from "./Tag";
export { TextArea, type TextAreaProps } from "./TextArea";
export { TextField, type TextFieldProps } from "./TextField";
/*
 * The shell. `Drawer` and `Menu` have no twin here, and that is a decision,
 * not an omission: on a phone the primary navigation is `TabBar`, and a drawer
 * stacked on top of a tab bar gives two answers to "where am I". A dropdown
 * anchored to a point is a pointer idea; the same choices reach a thumb as a
 * `Sheet`. Both exceptions are written down in `parity.test.ts`.
 */
export { AppBar, type AppBarProps } from "./AppBar";
export { Avatar, type AvatarProps } from "./Avatar";
export { PetAvatar, type PetAvatarProps } from "./PetAvatar";
export {
  PetCard,
  type PetCardAction,
  type PetCardProps,
} from "./PetCard";
export {
  PetIconPicker,
  type PetIconOption,
  type PetIconPickerProps,
} from "./PetIconPicker";
export { ChipGroup, type ChipGroupProps } from "./ChipGroup";
export {
  Divider,
  type DividerOrientation,
  type DividerProps,
} from "./Divider";
export { FilterChip, type FilterChipProps } from "./FilterChip";
export { Icon, type IconName, type IconProps, type IconSize } from "./Icon";
export {
  IconButton,
  type IconButtonProps,
  type IconButtonSize,
  type IconButtonVariant,
} from "./IconButton";
export { Sheet, type SheetProps } from "./Sheet";
export {
  TabBar,
  type TabBarItem,
  type TabBarItemRenderProps,
  type TabBarProps,
} from "./TabBar";

export type { AdditiveRisk, Direction, Grade, Level, Size } from "./types";
