/**
 * Checkbox — a boolean choice, with an optional indeterminate state.
 *
 * RAC's `Checkbox` is a `<label>`: label and description sit inside it, so both
 * are part of the accessible name. The mark is a drawing; the state is also
 * told by shape (tick, dash), never by colour alone.
 */
import { Checkbox as AriaCheckbox } from "react-aria-components";
import "./Checkbox.css";

export type CheckboxProps = {
  readonly label: string;
  readonly isSelected?: boolean;
  readonly defaultSelected?: boolean;
  readonly onChange?: (value: boolean) => void;
  readonly isIndeterminate?: boolean;
  readonly isDisabled?: boolean;
  readonly isInvalid?: boolean;
  readonly description?: string;
};

export function Checkbox({ label, description, ...field }: CheckboxProps) {
  return (
    <AriaCheckbox {...field} className="nv-Checkbox">
      {({ isSelected, isIndeterminate }) => (
        <>
          <span className="nv-Checkbox-box" aria-hidden="true">
            <svg
              className="nv-Checkbox-mark"
              viewBox="0 0 16 16"
              focusable="false"
            >
              {isIndeterminate ? (
                <path d="M3.5 8h9" />
              ) : isSelected ? (
                <path d="M3.5 8.5l3 3 6-7" />
              ) : null}
            </svg>
          </span>
          <span className="nv-Checkbox-text">
            <span className="nv-Checkbox-label">{label}</span>
            {description === undefined ? null : (
              <span className="nv-Checkbox-description">{description}</span>
            )}
          </span>
        </>
      )}
    </AriaCheckbox>
  );
}
