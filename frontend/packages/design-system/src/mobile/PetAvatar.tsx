/**
 * PetAvatar — the drawing of an animal: a silhouette in the colour of its coat, on a disc.
 *
 * The same paths the web draws, through `react-native-svg`, with the colours of the
 * active theme. It receives the key of the drawing and the name of the coat as plain
 * strings and falls back to the paw and to brown for a value it does not know.
 *
 * `label` decides whether it is read out, exactly as on the web: left out, next to the
 * animal's name, it is hidden from the screen reader.
 */
import Svg, { Circle, Path } from "react-native-svg";
import {
  controlSizes,
  PET_DRAWING_VIEW_BOX,
  petCoatOf,
  petDrawingOf,
} from "../tokens";
import { useTheme } from "./themeContext";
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
  const theme = useTheme();
  const drawing = petDrawingOf(iconKey);
  const { pet } = theme.colors;
  const half = PET_DRAWING_VIEW_BOX / 2;
  const named =
    label === undefined
      ? { accessible: false as const }
      : {
          accessible: true as const,
          accessibilityRole: "image" as const,
          accessibilityLabel: label,
        };

  return (
    <Svg
      {...named}
      width={controlSizes[size]}
      height={controlSizes[size]}
      viewBox={`0 0 ${String(PET_DRAWING_VIEW_BOX)} ${String(PET_DRAWING_VIEW_BOX)}`}
    >
      <Circle cx={half} cy={half} r={half} fill={pet.disc} />
      {drawing.coat.map((path) => (
        <Path
          key={path}
          d={path}
          fill={pet.coat[petCoatOf(coat)]}
          stroke={pet.ink}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      ))}
      {drawing.marks.map((path) => (
        <Path
          key={path}
          d={path}
          fill="none"
          stroke={pet.ink}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
