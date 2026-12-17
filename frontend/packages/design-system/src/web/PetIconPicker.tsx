/**
 * PetIconPicker — the choice of the drawing of an animal, among the few that exist.
 *
 * A radio group whose options are drawings: one tab stop, arrow keys to move, and each
 * option is announced with its name («Gatto»), because a drawing alone says nothing to
 * who cannot see it. The selected one is marked by a thick outline, not by colour alone.
 *
 * The coat is not chosen here: it paints every option the way the animal will look, and
 * the day the colour becomes editable it is one more control next to this one.
 *
 * Platform note: the mobile twin has the same props.
 */
import {
  Label,
  Radio as AriaRadio,
  RadioGroup as AriaRadioGroup,
} from "react-aria-components";
import { PetAvatar } from "./PetAvatar";
import "./PetIconPicker.css";

export type PetIconOption = {
  /** The key of the drawing, e.g. `cat_1`. */
  readonly id: string;
  /** Its name, already translated: «Gatto». */
  readonly label: string;
};

export type PetIconPickerProps = {
  /** The accessible name of the group: «Disegno». */
  readonly label: string;
  readonly options: readonly PetIconOption[];
  readonly value?: string;
  /** The coat the drawings are painted with. */
  readonly coat: string;
  readonly onChange: (id: string) => void;
};

export function PetIconPicker({
  label,
  options,
  value,
  coat,
  onChange,
}: PetIconPickerProps) {
  return (
    <AriaRadioGroup
      className="nv-PetIconPicker"
      orientation="horizontal"
      onChange={onChange}
      {...(value === undefined ? {} : { value })}
    >
      <Label className="nv-PetIconPicker-label">{label}</Label>
      <div className="nv-PetIconPicker-options">
        {options.map((option) => (
          <AriaRadio
            key={option.id}
            value={option.id}
            className="nv-PetIconPicker-option"
          >
            <PetAvatar iconKey={option.id} coat={coat} size="lg" />
            <span className="nv-PetIconPicker-name">{option.label}</span>
          </AriaRadio>
        ))}
      </div>
    </AriaRadioGroup>
  );
}
