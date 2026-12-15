/**
 * Avatar — the initials of a name in a circle.
 *
 * The initials arrive ready: deciding that "Orazio Contarino" becomes "OC" is
 * the application's business, not the design system's, and in some scripts it
 * is not two letters at all.
 *
 * `label` decides whether the circle is read out. Next to the name written in
 * full it is a second reading of the same thing, so leaving `label` out marks
 * the circle `aria-hidden`; standing alone, it is given the name as an image.
 *
 * Platform note: the mobile twin has the same props.
 */
import "./Avatar.css";
import type { Size } from "./types";

export type AvatarProps = {
  /** One to three characters, already shortened by the application. */
  readonly initials: string;
  /**
   * The accessible name. Leave it out when the name is written next to the
   * circle: the circle then disappears from the screen reader, as it should.
   */
  readonly label?: string;
  readonly size?: Size;
};

export function Avatar({ initials, label, size = "md" }: AvatarProps) {
  const className = `nv-Avatar nv-Avatar--${size}`;
  return label === undefined ? (
    <span className={className} aria-hidden="true">
      {initials}
    </span>
  ) : (
    <span className={className} role="img" aria-label={label}>
      {initials}
    </span>
  );
}
