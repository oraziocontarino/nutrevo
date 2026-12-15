/**
 * FilterBar — the one row that sits above every filtered list.
 *
 * The animal is the filter nine readers out of ten reach for, so it must not
 * cost an opening: Cane and Gatto are two always visible pills, mutually
 * exclusive, and pressing the one already on turns it off. Everything else lives
 * behind «Filtri», which is where a filter used once in a while belongs.
 *
 * Mounting only: this component takes primitives and gives back events, the same
 * way a design system component does. It knows nothing of the route, of
 * `useProductFilters` or of the catalogue — which is what lets Cerca and
 * Classifiche share it, even though only one of the two has a sheet.
 *
 * The twin of `apps/web/src/components/FilterBar.tsx`, prop for prop.
 */
import { StyleSheet, Text, View } from "react-native";
import {
  Badge,
  Button,
  ChipGroup,
  FilterChip,
  Icon,
  useTheme,
} from "@nutrevo/design-system/mobile";
import { spacing, typography } from "@nutrevo/design-system/tokens";
import { SpeciesSchema, type Species } from "@nutrevo/contracts";
import { formatInteger, it, translate } from "../i18n/it";

/**
 * The sheet's half of the bar. Absent on a screen where there is nothing else to
 * filter by — Classifiche enumerates its own categories, so a sheet there would
 * open on four empty groups.
 */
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
  const theme = useTheme();

  return (
    <View style={styles.bar}>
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

      <View style={styles.actions}>
        {sheet === undefined ? null : (
          <Button
            variant="secondary"
            size="sm"
            onPress={sheet.onOpen}
            aria-label={it.filters.openLabel(sheet.activeCount)}
          >
            {/*
             * The word stays visible and the count is said in full, which is
             * the whole reason `aria-label` exists on this button: the badge
             * says «3» to the eye, and to whoever is listening a bare 3 means
             * nothing — hence `it.filters.openLabel`.
             */}
            <Icon name="filter" size="sm" />
            <Text style={[styles.buttonLabel, { color: theme.colors.text }]}>
              {it.filters.title}
            </Text>
            {/* Never a drawn «0»: a badge that says nothing is noise with a
                border. */}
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
          <Button variant="ghost" size="sm" onPress={onClear}>
            {it.filters.clear}
          </Button>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { gap: spacing.sm },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  buttonLabel: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
});
