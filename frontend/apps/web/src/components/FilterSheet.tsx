/**
 * FilterSheet — everything the bar does not keep in sight.
 *
 * It is the design system's `Sheet`, which is RAC's `Modal` + `Dialog`: the focus
 * trap, Escape, the click outside and the scroll lock underneath are all the
 * library's, and nothing here re-implements them. There is deliberately **no second
 * desktop variant**: a panel beside the results would be a second place for a defect
 * to hide, and the sheet reads fine on a wide screen too.
 *
 * Four groups, in the order a reader narrows down: the animal, then its age, then
 * the kind of food, then the needs. Every option comes from the contract's own list
 * and every word from `@nutrevo/i18n` — nothing in this file is a hand written
 * label, so a value added to a schema shows up here by itself.
 *
 * The visible heading of each group is `aria-hidden`: `ChipGroup` already carries
 * the very same words as the group's accessible name, and a screen reader that read
 * both would say «Animale» twice before the first chip.
 */
import type { ProductFiltersControl } from "@nutrevo/business-logic";
import {
  LifeStageSchema,
  ProductFormSchema,
  ProductTargetSchema,
  SpeciesSchema,
} from "@nutrevo/contracts";
import {
  Button,
  ChipGroup,
  Divider,
  FilterChip,
  Sheet,
} from "@nutrevo/design-system/web";
import type { ReactNode } from "react";
import { it, translate } from "../i18n/it";
import "./FilterSheet.css";

export type FilterSheetProps = {
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** The filters themselves, from `useProductFilters`: the sheet owns no state. */
  readonly control: ProductFiltersControl;
  /**
   * How many products the current filters leave, or `undefined` when the catalogue
   * has not been asked yet. A button that promises a wrong number is worse than a
   * button without one, so when it is unknown the button says so.
   */
  readonly resultCount?: number;
};

export function FilterSheet({
  isOpen,
  onOpenChange,
  control,
  resultCount,
}: FilterSheetProps) {
  const close = (): void => {
    onOpenChange(false);
  };

  return (
    <Sheet
      title={it.filters.title}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      footer={
        <>
          <Button
            variant="ghost"
            onPress={control.clear}
            isDisabled={control.isEmpty}
          >
            {it.filters.clear}
          </Button>
          <Button variant="primary" onPress={close}>
            {resultCount === undefined
              ? it.filters.showResultsUnknown
              : it.filters.showResults(resultCount)}
          </Button>
        </>
      }
    >
      <FilterGroup label={it.filters.groups.species}>
        {SpeciesSchema.options.map((option) => (
          <FilterChip
            key={option}
            label={translate.species(option)}
            isSelected={control.filters.species === option}
            onChange={() => {
              control.toggleSpecies(option);
            }}
          />
        ))}
      </FilterGroup>

      <Divider />

      <FilterGroup label={it.filters.groups.lifeStage}>
        {LifeStageSchema.options.map((option) => (
          <FilterChip
            key={option}
            label={translate.lifeStage(option)}
            isSelected={control.filters.lifeStage === option}
            onChange={() => {
              control.toggleLifeStage(option);
            }}
          />
        ))}
      </FilterGroup>

      <Divider />

      <FilterGroup label={it.filters.groups.form}>
        {ProductFormSchema.options.map((option) => (
          <FilterChip
            key={option}
            label={translate.productForm(option)}
            isSelected={control.filters.form === option}
            onChange={() => {
              control.toggleForm(option);
            }}
          />
        ))}
      </FilterGroup>

      <Divider />

      {/* The needs are the only group that combines: the server ANDs them, so a
          reader may hold «sterilizzato» and «controllo del peso» at once. */}
      <FilterGroup label={it.filters.groups.targets}>
        {ProductTargetSchema.options.map((option) => (
          <FilterChip
            key={option}
            label={translate.productTarget(option)}
            isSelected={control.isTargetSelected(option)}
            onChange={() => {
              control.toggleTarget(option);
            }}
          />
        ))}
      </FilterGroup>
    </Sheet>
  );
}

/** One titled row of chips. The title is drawn once and announced once. */
function FilterGroup({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="nvw-FilterSheet-group">
      <p className="nvw-FilterSheet-groupLabel" aria-hidden="true">
        {label}
      </p>
      <ChipGroup label={label}>{children}</ChipGroup>
    </section>
  );
}
