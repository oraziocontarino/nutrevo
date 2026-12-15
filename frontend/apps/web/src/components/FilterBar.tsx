/**
 * FilterBar — the one row that sits above every filtered list.
 *
 * The animal is the filter nine readers out of ten reach for, so it must not cost
 * an opening: Cane and Gatto are two always visible pills, mutually exclusive, and
 * pressing the one already on turns it off. Everything else lives behind «Filtri»,
 * which is where a filter that is used once in a while belongs.
 *
 * Mounting only: this component takes primitives and gives back events, the same
 * way a design system component does. It knows nothing of the URL, of
 * `useProductFilters` or of the catalogue — which is what lets Cerca and
 * Classifiche share it, even though only one of the two has a sheet.
 */
import {
  Badge,
  Button,
  ChipGroup,
  FilterChip,
  Icon,
} from "@nutrevo/design-system/web";
import { SpeciesSchema, type Species } from "@nutrevo/contracts";
import { formatInteger, it, translate } from "../i18n/it";
import "./FilterBar.css";

/** The sheet's half of the bar. Absent on a screen where there is nothing else to
 * filter by — Classifiche enumerates its own categories, so a sheet there would
 * open on four empty groups. */
export type FilterBarSheet = {
  readonly activeCount: number;
  readonly onOpen: () => void;
};

export type FilterBarProps = {
  /** The animal in force. Absent means every animal, which is the default. */
  readonly species?: Species;
  readonly onToggleSpecies: (value: Species) => void;
  /** Whether no filter at all is on: «Azzera» is hidden when there is nothing to clear. */
  readonly isEmpty: boolean;
  readonly onClear: () => void;
  readonly sheet?: FilterBarSheet;
};

export function FilterBar({
  species,
  onToggleSpecies,
  isEmpty,
  onClear,
  sheet,
}: FilterBarProps) {
  return (
    <div className="nvw-FilterBar">
      {/* The pills come from the contract's own list, so a third animal appears
          here the day it is added rather than being quietly left out. */}
      <ChipGroup label={it.filters.groups.species}>
        {SpeciesSchema.options.map((option) => (
          <FilterChip
            key={option}
            label={translate.species(option)}
            isSelected={species === option}
            onChange={() => {
              onToggleSpecies(option);
            }}
          />
        ))}
      </ChipGroup>

      <div className="nvw-FilterBar-actions">
        {sheet === undefined ? null : (
          <Button
            variant="secondary"
            onPress={sheet.onOpen}
            aria-label={it.filters.openLabel(sheet.activeCount)}
          >
            <Icon name="filter" size="sm" />
            <span className="nvw-FilterBar-buttonLabel">
              {it.filters.title}
            </span>
            {/* Never a drawn «0»: a badge that says nothing is noise with a border. */}
            {sheet.activeCount > 0 ? (
              <Badge
                label={formatInteger(sheet.activeCount)}
                tone="accent"
                size="sm"
              />
            ) : null}
          </Button>
        )}
        {isEmpty ? null : (
          <Button variant="ghost" onPress={onClear}>
            {it.filters.clear}
          </Button>
        )}
      </div>
    </div>
  );
}
