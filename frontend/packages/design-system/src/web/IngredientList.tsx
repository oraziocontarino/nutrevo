/**
 * IngredientList — the recipe, in the order the label declares it.
 *
 * The order is information, so by default this is an `<ol>`. A flag is shown
 * as a dot *and* its word (`flagLabel`, written by the app); without a word
 * no dot is drawn, since a dot alone would tell by colour only. A `null`
 * percentage means "not declared": nothing is printed.
 */
import "./IngredientList.css";

export type IngredientFlag = "positive" | "neutral" | "warning";

export type IngredientListItem = {
  readonly id: string;
  readonly name: string;
  /** 0–100; `null` or absent means not declared. */
  readonly percentage?: number | null;
  readonly flag?: IngredientFlag;
  /** The word of the flag, already translated. */
  readonly flagLabel?: string;
};

export type IngredientListProps = {
  readonly items: readonly IngredientListItem[];
  /** Shown when there are no ingredients. */
  readonly emptyLabel: string;
  /** Defaults to `true`: the recipe is an ordered list. */
  readonly ordered?: boolean;
};

const percentFormat = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
});

export function IngredientList({
  items,
  emptyLabel,
  ordered = true,
}: IngredientListProps) {
  if (items.length === 0) {
    return <p className="nv-IngredientList-empty">{emptyLabel}</p>;
  }

  const List = ordered ? "ol" : "ul";

  return (
    <List className="nv-IngredientList">
      {items.map((item) => (
        <li
          key={item.id}
          className={`nv-IngredientList-item nv-IngredientList-item--${item.flag ?? "none"}`}
        >
          <span className="nv-IngredientList-name">{item.name}</span>
          {item.percentage === undefined || item.percentage === null ? null : (
            <span className="nv-IngredientList-percentage">
              {percentFormat.format(item.percentage / 100)}
            </span>
          )}
          {item.flag === undefined || item.flagLabel === undefined ? null : (
            <span className="nv-IngredientList-flag">
              <span className="nv-IngredientList-dot" aria-hidden="true" />
              {item.flagLabel}
            </span>
          )}
        </li>
      ))}
    </List>
  );
}
