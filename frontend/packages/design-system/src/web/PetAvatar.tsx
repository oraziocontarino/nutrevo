/**
 * PetAvatar — the drawing of an animal: a silhouette in the colour of its coat, on a disc.
 *
 * It receives the **key** of the drawing and the **name** of the coat as plain
 * strings — the design system does not import the contracts — and falls back to the
 * paw and to brown for a value it does not know, so a pet saved by a newer app still
 * shows something.
 *
 * `label` decides whether it is read out, as on `Avatar`: next to the name written in
 * full, leave it out and the drawing disappears from the screen reader.
 *
 * Platform note: the mobile twin draws the very same paths with `react-native-svg`.
 */
import { PET_DRAWING_VIEW_BOX, petCoatOf, petDrawingOf } from "../tokens";
import "./PetAvatar.css";
import type { Size } from "./types";

export type PetAvatarProps = {
  /** Which drawing, e.g. `cat_1`. */
  readonly iconKey: string;
  /** The coat colour, by token name, e.g. `ginger`. */
  readonly coat: string;
  readonly size?: Size;
  /** The accessible name. Leave it out when the animal's name is written beside it. */
  readonly label?: string;
};

export function PetAvatar({
  iconKey,
  coat,
  size = "md",
  label,
}: PetAvatarProps) {
  const drawing = petDrawingOf(iconKey);
  const half = PET_DRAWING_VIEW_BOX / 2;
  const named =
    label === undefined
      ? { "aria-hidden": true as const }
      : { role: "img" as const, "aria-label": label };

  return (
    <svg
      {...named}
      className={`nv-PetAvatar nv-PetAvatar--${size}`}
      viewBox={`0 0 ${String(PET_DRAWING_VIEW_BOX)} ${String(PET_DRAWING_VIEW_BOX)}`}
      focusable="false"
    >
      <circle className="nv-PetAvatar-disc" cx={half} cy={half} r={half} />
      {drawing.coat.map((path) => (
        <path
          key={path}
          className="nv-PetAvatar-coat"
          style={{ fill: `var(--nv-color-pet-coat-${petCoatOf(coat)})` }}
          d={path}
        />
      ))}
      {drawing.marks.map((path) => (
        <path key={path} className="nv-PetAvatar-mark" d={path} />
      ))}
    </svg>
  );
}
