/**
 * FilterChip — a pill that is either on or off, on RAC's `ToggleButton`.
 *
 * `aria-pressed` and the keyboard come from the library. What this adds is the
 * rule that matters: the selected state is never told by colour alone. A
 * selected chip grows a tick and a full border, so it is still legible in
 * greyscale, to a colour-blind reader and through a bad screen.
 *
 * Platform note: the mobile twin is a `Pressable` with
 * `accessibilityState={{ selected }}` and the same props.
 */
import { ToggleButton } from "react-aria-components";
import "./FilterChip.css";
import { Icon } from "./Icon";

export type FilterChipProps = {
  /** The visible label, already translated. */
  readonly label: string;
  readonly isSelected: boolean;
  readonly onChange: (isSelected: boolean) => void;
  /** How many items the filter would leave. Shown after the label. */
  readonly count?: number;
  readonly isDisabled?: boolean;
};

export function FilterChip({
  label,
  isSelected,
  onChange,
  count,
  isDisabled = false,
}: FilterChipProps) {
  return (
    <ToggleButton
      className="nv-FilterChip"
      isSelected={isSelected}
      onChange={onChange}
      isDisabled={isDisabled}
    >
      {isSelected ? (
        <span className="nv-FilterChip-tick">
          <Icon name="check" size="sm" />
        </span>
      ) : null}
      <span className="nv-FilterChip-label">{label}</span>
      {count === undefined ? null : (
        <span className="nv-FilterChip-count">{count}</span>
      )}
    </ToggleButton>
  );
}
