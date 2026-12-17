/**
 * «Nuovo animale» / «Modifica» — one sheet, one form, for adding a pet and for changing
 * one.
 *
 * The form is `usePetForm` of business-logic, the **same hook** the web mounts: the
 * contract's own schema, the weight typed as text, the birth date written as precisely
 * as the person knows it, a refused `422` under its field. This file binds the fields.
 *
 * Platform note: React Native has no date picker in the dependencies and adding one is
 * not this file's decision, so the birth date is typed — `AAAA-MM-GG`, `AAAA-MM` or
 * `AAAA` — and the «so più o meno l'età» choice, which needs no date at all, is the
 * way for whoever would rather not.
 *
 * Mounted only while the sheet is open, so each opening starts from the pet it is
 * about.
 */
import { StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import {
  Button,
  Checkbox,
  Dialog,
  PetIconPicker,
  Radio,
  RadioGroup,
  Select,
  TextField,
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import {
  fieldMessageOf,
  petIconKeyOf,
  productTargetOf,
  speciesOf,
  usePetForm,
  type BirthMode,
} from "@nutrevo/business-logic";
import type { Pet, ProductTarget } from "@nutrevo/contracts";
import { it } from "../i18n/it";
import {
  PET_ICON_ITEMS,
  PRODUCT_TARGET_ITEMS,
  SPECIES_ITEMS,
} from "../i18n/options";
import { Paragraph } from "./Screen";

const BIRTH_MODES: readonly {
  readonly id: BirthMode;
  readonly label: string;
}[] = [
  { id: "day", label: it.pets.birth.day },
  { id: "month", label: it.pets.birth.month },
  { id: "year", label: it.pets.birth.year },
  { id: "approximate", label: it.pets.birth.approximate },
];

const PLACEHOLDERS: Readonly<
  Record<Exclude<BirthMode, "approximate">, string>
> = { day: "2019-05-14", month: "2019-05", year: "2019" };

/** The digits of a text field as a whole number; nothing typed is zero. */
function wholeNumber(text: string): number {
  const digits = text.replace(/\D/g, "");
  return digits === "" ? 0 : Number(digits);
}

export type PetFormSheetProps = {
  /** The pet being changed. Absent means a new one. */
  readonly pet?: Pet;
  readonly onClose: () => void;
};

export function PetFormSheet({ pet, onClose }: PetFormSheetProps) {
  const {
    control,
    onSubmit,
    isSubmitting,
    birthMode,
    setBirthMode,
    approximateAge,
    setApproximateAge,
    icon,
    chooseIcon,
  } = usePetForm({
    ...(pet === undefined ? {} : { pet }),
    onDone: onClose,
  });

  return (
    <Dialog
      heading={
        pet === undefined ? it.pets.addTitle : it.pets.editTitle(pet.name)
      }
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            {it.pets.cancel}
          </Button>
          <Button
            isPending={isSubmitting}
            onPress={() => {
              void onSubmit();
            }}
          >
            {isSubmitting ? it.pets.saving : it.pets.save}
          </Button>
        </>
      }
    >
      <View style={styles.form}>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => {
            const source = fieldMessageOf(fieldState.error);
            return (
              <TextField
                label={it.pets.nameLabel}
                value={field.value}
                onChange={field.onChange}
                isRequired
                isInvalid={fieldState.invalid}
                {...(source?.kind === "message"
                  ? { errorMessage: source.message }
                  : {})}
              />
            );
          }}
        />

        <Controller
          control={control}
          name="species"
          render={({ field, fieldState }) => {
            const source = fieldMessageOf(fieldState.error);
            return (
              <Select
                label={it.pets.speciesLabel}
                placeholder={it.pets.speciesPlaceholder}
                items={SPECIES_ITEMS}
                selectedKey={field.value ?? null}
                onSelectionChange={(key) => {
                  const species = speciesOf(key);
                  if (species !== undefined) {
                    field.onChange(species);
                  }
                }}
                isRequired
                isInvalid={fieldState.invalid}
                {...(source?.kind === "message"
                  ? { errorMessage: source.message }
                  : {})}
              />
            );
          }}
        />

        <Controller
          control={control}
          name="weightKg"
          render={({ field, fieldState }) => {
            const source = fieldMessageOf(fieldState.error);
            return (
              <TextField
                label={it.pets.weightLabel}
                description={it.pets.weightDescription}
                value={field.value}
                onChange={field.onChange}
                isRequired
                isInvalid={fieldState.invalid}
                {...(source?.kind === "message"
                  ? { errorMessage: source.message }
                  : {})}
              />
            );
          }}
        />

        <RadioGroup
          label={it.pets.birth.precisionLabel}
          description={it.pets.birth.description}
          value={birthMode}
          onChange={(mode) => {
            const chosen = BIRTH_MODES.find(
              (candidate) => candidate.id === mode,
            );
            if (chosen !== undefined) {
              setBirthMode(chosen.id);
            }
          }}
        >
          {BIRTH_MODES.map((mode) => (
            <Radio key={mode.id} value={mode.id} label={mode.label} />
          ))}
        </RadioGroup>

        {birthMode === "approximate" ? (
          <View style={styles.row}>
            <TextField
              label={it.pets.birth.approximateYearsLabel}
              type="tel"
              value={String(approximateAge.years)}
              onChange={(text) => {
                setApproximateAge({
                  years: wholeNumber(text),
                  months: approximateAge.months,
                });
              }}
            />
            <TextField
              label={it.pets.birth.approximateMonthsLabel}
              type="tel"
              value={String(approximateAge.months)}
              onChange={(text) => {
                setApproximateAge({
                  years: approximateAge.years,
                  months: wholeNumber(text),
                });
              }}
            />
          </View>
        ) : (
          <Controller
            control={control}
            name="birthDate"
            render={({ field, fieldState }) => {
              const source = fieldMessageOf(fieldState.error);
              return (
                <TextField
                  label={
                    birthMode === "day"
                      ? it.pets.birth.dayLabel
                      : birthMode === "month"
                        ? it.pets.birth.monthLabel
                        : it.pets.birth.yearLabel
                  }
                  type={birthMode === "year" ? "tel" : "date"}
                  placeholder={PLACEHOLDERS[birthMode]}
                  value={field.value}
                  onChange={field.onChange}
                  isRequired
                  isInvalid={fieldState.invalid}
                  {...(source?.kind === "message"
                    ? { errorMessage: source.message }
                    : {})}
                />
              );
            }}
          />
        )}

        <Controller
          control={control}
          name="targets"
          render={({ field }) => (
            <View style={styles.group} accessibilityRole="none">
              <Paragraph>{it.pets.targetsLabel}</Paragraph>
              <Paragraph tone="muted">{it.pets.targetsDescription}</Paragraph>
              {PRODUCT_TARGET_ITEMS.map((item) => (
                <Checkbox
                  key={item.id}
                  label={item.label}
                  isSelected={field.value.some((target) => target === item.id)}
                  onChange={(isSelected) => {
                    const target = productTargetOf(item.id);
                    if (target === undefined) {
                      return;
                    }
                    const current: readonly ProductTarget[] = field.value;
                    field.onChange(
                      isSelected
                        ? [...current, target]
                        : current.filter((kept) => kept !== target),
                    );
                  }}
                />
              ))}
            </View>
          )}
        />

        <PetIconPicker
          label={it.pets.iconLabel}
          options={PET_ICON_ITEMS}
          {...(icon === undefined ? {} : { value: icon.key })}
          coat={icon?.color ?? "brown"}
          onChange={(id) => {
            const key = petIconKeyOf(id);
            if (key !== undefined) {
              chooseIcon(key);
            }
          }}
        />
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  row: { flexDirection: "row", gap: spacing.md },
  group: { gap: spacing.sm },
});
