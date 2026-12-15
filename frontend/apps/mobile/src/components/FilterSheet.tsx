/**
 * FilterSheet — everything the bar does not keep in sight.
 *
 * It is the design system's `Sheet`, which on this platform is a React Native
 * `Modal`: the hardware back button, the backdrop and `accessibilityViewIsModal`
 * are all the component's, and nothing here re-implements them.
 *
 * Four groups, in the order a reader narrows down: the animal, then its age,
 * then the kind of food, then the needs. Every option comes from the contract's
 * own list and every word from `@nutrevo/i18n` — nothing in this file is a hand
 * written label, so a value added to a schema shows up here by itself, and no
 * threshold or option list is spelled out twice across the two platforms.
 *
 * The visible heading of each group is hidden from the screen reader:
 * `ChipGroup` already carries the very same words as the group's accessible
 * name, and a reader that heard both would get «Animale» twice before the first
 * chip.
 *
 * The twin of `apps/web/src/components/FilterSheet.tsx`, prop for prop, plus the
 * bottom inset React Native cannot read from `env()`.
 */
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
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
  useTheme,
} from "@nutrevo/design-system/mobile";
import { spacing, typography } from "@nutrevo/design-system/tokens";
import { it, translate } from "../i18n/it";

export type FilterSheetProps = {
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** The filters themselves, from `useProductFilters`: the sheet owns no state. */
  readonly control: ProductFiltersControl;
  /**
   * How many products the current filters leave, or `undefined` when the
   * catalogue has not been asked yet. A button that promises a wrong number is
   * worse than a button without one, so when it is unknown the button says so.
   */
  readonly resultCount?: number;
  /** `useSafeAreaInsets().bottom`, decided by the application. */
  readonly safeAreaInset?: number;
};

export function FilterSheet({
  isOpen,
  onOpenChange,
  control,
  resultCount,
  safeAreaInset,
}: FilterSheetProps) {
  const close = (): void => {
    onOpenChange(false);
  };

  return (
    <Sheet
      title={it.filters.title}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      {...(safeAreaInset === undefined ? {} : { safeAreaInset })}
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
  const theme = useTheme();
  return (
    <View style={styles.group}>
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.groupLabel, { color: theme.colors.textMuted }]}
      >
        {label}
      </Text>
      <ChipGroup label={label}>{children}</ChipGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  groupLabel: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
});
