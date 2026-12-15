/**
 * Radio — one option of a `RadioGroup`.
 *
 * The selected dot is a shape inside the ring, so the state is not told by
 * colour alone.
 */
import { Radio as AriaRadio } from "react-aria-components";
import "./Radio.css";

export type RadioProps = {
  readonly value: string;
  readonly label: string;
  readonly isDisabled?: boolean;
};

export function Radio({ label, ...field }: RadioProps) {
  return (
    <AriaRadio {...field} className="nv-Radio">
      <span className="nv-Radio-ring" aria-hidden="true" />
      <span className="nv-Radio-label">{label}</span>
    </AriaRadio>
  );
}
