/**
 * Switch — an immediate on/off setting.
 *
 * RAC's `Switch` (role switch, Space to toggle). The thumb position tells the
 * state together with the track fill, not colour alone.
 */
import { Switch as AriaSwitch } from "react-aria-components";
import "./Switch.css";

export type SwitchProps = {
  readonly label: string;
  readonly isSelected?: boolean;
  readonly onChange?: (value: boolean) => void;
  readonly isDisabled?: boolean;
  /** Which side of the track the label sits on. */
  readonly labelPosition?: "start" | "end";
};

export function Switch({
  label,
  labelPosition = "end",
  ...field
}: SwitchProps) {
  return (
    <AriaSwitch
      {...field}
      className={`nv-Switch nv-Switch--label-${labelPosition}`}
    >
      <span className="nv-Switch-track" aria-hidden="true">
        <span className="nv-Switch-thumb" />
      </span>
      <span className="nv-Switch-label">{label}</span>
    </AriaSwitch>
  );
}
