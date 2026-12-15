/**
 * The web components, built on react-aria-components.
 *
 * The theme is imported once by the application:
 *   import "@nutrevo/design-system/web/theme.css";
 * Each component imports its own stylesheet for its side effect.
 *
 * How to add one: see README.md next to this file.
 */
export const DESIGN_SYSTEM_WEB_VERSION = "0.0.0";

export { AdditiveCard, type AdditiveCardProps } from "./AdditiveCard";
export { BarcodeScanner, type BarcodeScannerProps } from "./BarcodeScanner";
export {
  Button,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
} from "./Button";
export { CriterionRow, type CriterionRowProps } from "./CriterionRow";
export { Dialog, type DialogProps } from "./Dialog";
export { FormField, type FormFieldProps } from "./FormField";
export { ScaleBar, type ScaleBand, type ScaleBarProps } from "./ScaleBar";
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
export {
  fromListBoxSelection,
  toListBoxSelection,
  type ListBoxSelection,
} from "./listBoxSelection";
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
export type { AdditiveRisk, Direction, Grade, Level, Size } from "./types";
