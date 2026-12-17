/**
 * «Nuovo animale» / «Modifica» — one dialog, one form, for adding a pet and for changing
 * one.
 *
 * Everything that decides anything is in `usePetForm` of business-logic — the contract's
 * own schema, the weight typed as text, the birth date written as precisely as the
 * person knows it, a refused `422` under its field — because the mobile twin mounts the
 * same hook. What is here is the binding of each field to its control.
 *
 * The form is mounted only while the dialog is open, so each opening starts from the
 * pet it is about: a form that outlives its dialog would show the last animal's
 * values on the next one.
 */
import { Controller } from "react-hook-form";
import {
  Button,
  Checkbox,
  Dialog,
  PetIconPicker,
  RadioGroup,
  Radio,
  Select,
  TextField,
} from "@nutrevo/design-system/web";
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
import "../screens/screens.css";

const FORM_ID = "nvw-pet-form";

const BIRTH_MODES: readonly {
  readonly id: BirthMode;
  readonly label: string;
}[] = [
  { id: "day", label: it.pets.birth.day },
  { id: "month", label: it.pets.birth.month },
  { id: "year", label: it.pets.birth.year },
  { id: "approximate", label: it.pets.birth.approximate },
];

/** The digits of a text field as a whole number; nothing typed is zero. */
function wholeNumber(text: string): number {
  const digits = text.replace(/\D/g, "");
  return digits === "" ? 0 : Number(digits);
}

export type PetFormDialogProps = {
  /** The pet being changed. Absent means a new one. */
  readonly pet?: Pet;
  readonly onClose: () => void;
};

export function PetFormDialog({ pet, onClose }: PetFormDialogProps) {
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
      isDismissable={false}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            {it.pets.cancel}
          </Button>
          <Button type="submit" form={FORM_ID} isPending={isSubmitting}>
            {isSubmitting ? it.pets.saving : it.pets.save}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        className="nvw-Screen-form"
        noValidate
        onSubmit={(event) => {
          void onSubmit(event);
        }}
      >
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
          <div className="nvw-Screen-actions">
            <TextField
              label={it.pets.birth.approximateYearsLabel}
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
              value={String(approximateAge.months)}
              onChange={(text) => {
                setApproximateAge({
                  years: approximateAge.years,
                  months: wholeNumber(text),
                });
              }}
            />
          </div>
        ) : null}

        {birthMode === "approximate" ? null : (
          <Controller
            control={control}
            name="birthDate"
            render={({ field, fieldState }) => {
              const source = fieldMessageOf(fieldState.error);
              const label =
                birthMode === "day"
                  ? it.pets.birth.dayLabel
                  : birthMode === "month"
                    ? it.pets.birth.monthLabel
                    : it.pets.birth.yearLabel;
              return (
                <TextField
                  label={label}
                  type={
                    birthMode === "day"
                      ? "date"
                      : birthMode === "month"
                        ? "month"
                        : "text"
                  }
                  {...(birthMode === "year" ? { placeholder: "2019" } : {})}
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
            <fieldset className="nvw-Preferences-fieldset">
              <legend className="nvw-Screen-sectionTitle">
                {it.pets.targetsLabel}
              </legend>
              <p className="nvw-Screen-text">{it.pets.targetsDescription}</p>
              <div className="nvw-Preferences-grid">
                {PRODUCT_TARGET_ITEMS.map((item) => (
                  <Checkbox
                    key={item.id}
                    label={item.label}
                    isSelected={field.value.some(
                      (target) => target === item.id,
                    )}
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
              </div>
            </fieldset>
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
      </form>
    </Dialog>
  );
}
