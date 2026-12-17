/**
 * PetCard — one animal of the family: its drawing, its name, a line of facts, what it
 * must eat with care, and the two things that can be done to it.
 *
 * Everything arrives as text already written: the age, the weight and the labels of the
 * conditions are the application's words, not the design system's. The two actions
 * carry a visible `label` and an `accessibleLabel` that names the animal — a list of
 * four «Modifica» buttons tells a screen reader nothing.
 *
 * Platform note: the mobile twin has the same props.
 */
import { Button } from "./Button";
import { PetAvatar } from "./PetAvatar";
import "./PetCard.css";

export type PetCardAction = {
  /** The visible label: «Modifica». */
  readonly label: string;
  /** The accessible name, which says whose: «Modifica Briciola». */
  readonly accessibleLabel: string;
  readonly onPress: () => void;
};

export type PetCardProps = {
  readonly name: string;
  /** Which drawing, e.g. `cat_1`. */
  readonly iconKey: string;
  /** The coat colour, by token name. */
  readonly coat: string;
  /** The line of facts: «Gatto · 6 anni e 9 mesi · 4,2 kg». */
  readonly details: string;
  /** The conditions, as labels. Empty draws `noTargetsLabel` instead. */
  readonly targets: readonly string[];
  /** The accessible name of the list of conditions. */
  readonly targetsLabel: string;
  /** What to say when there is nothing to declare: «Nessuna esigenza particolare». */
  readonly noTargetsLabel: string;
  readonly edit: PetCardAction;
  readonly remove: PetCardAction;
};

export function PetCard({
  name,
  iconKey,
  coat,
  details,
  targets,
  targetsLabel,
  noTargetsLabel,
  edit,
  remove,
}: PetCardProps) {
  return (
    <article className="nv-PetCard">
      <PetAvatar iconKey={iconKey} coat={coat} size="lg" />
      <div className="nv-PetCard-body">
        <h3 className="nv-PetCard-name">{name}</h3>
        <p className="nv-PetCard-details">{details}</p>
        {targets.length === 0 ? (
          <p className="nv-PetCard-none">{noTargetsLabel}</p>
        ) : (
          <ul className="nv-PetCard-targets" aria-label={targetsLabel}>
            {targets.map((target) => (
              <li key={target} className="nv-PetCard-target">
                {target}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="nv-PetCard-actions">
        <Button
          variant="secondary"
          size="sm"
          aria-label={edit.accessibleLabel}
          onPress={edit.onPress}
        >
          {edit.label}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={remove.accessibleLabel}
          onPress={remove.onPress}
        >
          {remove.label}
        </Button>
      </div>
    </article>
  );
}
