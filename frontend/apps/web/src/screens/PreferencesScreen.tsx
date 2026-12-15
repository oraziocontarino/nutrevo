/**
 * Preferenze alimentari — what the reader wants kept out of what we show them.
 *
 * Preferences filter and sort; they never touch a score, which is why nothing
 * here reads `scoring.ts`.
 *
 * The form is react-hook-form with `zodResolver(DietaryPreferencesSchema)`, the
 * contract's own schema, and submits through `useDietaryPreferences().update`.
 * There is no `useDietaryPreferencesForm` in business-logic yet and the mobile
 * twin would write this again word for word: flagged for the orchestrator.
 */
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Alert,
  Button,
  Checkbox,
  Select,
  Skeleton,
} from "@nutrevo/design-system/web";
import { useDietaryPreferences } from "@nutrevo/business-logic";
import {
  AdditiveRiskSchema,
  DietaryPreferencesSchema,
  INGREDIENT_CATEGORIES,
  LifeStageSchema,
  SpeciesSchema,
} from "@nutrevo/contracts";
import type {
  AdditiveRisk,
  DietaryPreferences,
  IngredientCategory,
  LifeStage,
  Species,
} from "@nutrevo/contracts";
import { it, translate } from "../i18n/it";
import {
  ADDITIVE_RISK_ITEMS,
  LIFE_STAGE_ITEMS,
  SPECIES_ITEMS,
} from "../i18n/options";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";
import "./PreferencesScreen.css";

/* A key of a `Select` back into the contract's enum: parsed, never asserted. */

function speciesOf(value: string | null): Species | undefined {
  const parsed = SpeciesSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

function lifeStageOf(value: string | null): LifeStage | undefined {
  const parsed = LifeStageSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

function riskOf(value: string | null): AdditiveRisk | undefined {
  const parsed = AdditiveRiskSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function PreferencesScreen() {
  const { preferences, update, isLoading, isSaving } = useDietaryPreferences();
  const [isSaved, setIsSaved] = useState(false);

  const { control, handleSubmit, reset } = useForm<DietaryPreferences>({
    resolver: zodResolver(DietaryPreferencesSchema),
    mode: "onBlur",
    defaultValues: { avoidIngredientCategories: [] },
  });

  // What the server holds becomes what the form holds, once it has arrived.
  useEffect(() => {
    if (preferences !== undefined) {
      reset(preferences);
    }
  }, [preferences, reset]);

  const onSubmit = handleSubmit((values) => {
    update(values);
    setIsSaved(true);
  });

  if (isLoading) {
    return <Skeleton shape="block" lines={4} label={it.preferences.loading} />;
  }

  return (
    <>
      <ScreenHeader
        title={it.preferences.title}
        description={it.preferences.description}
      />

      {isSaved ? (
        <Alert tone="success" title={it.preferences.savedTitle} />
      ) : null}

      <form
        className="nvw-Screen-form"
        onSubmit={(event) => {
          void onSubmit(event);
        }}
      >
        <Controller
          control={control}
          name="species"
          render={({ field }) => (
            <Select
              label={it.preferences.speciesLabel}
              placeholder={it.preferences.speciesPlaceholder}
              items={SPECIES_ITEMS}
              selectedKey={field.value ?? null}
              onSelectionChange={(key) => {
                field.onChange(speciesOf(key));
              }}
            />
          )}
        />

        <Controller
          control={control}
          name="lifeStage"
          render={({ field }) => (
            <Select
              label={it.preferences.lifeStageLabel}
              placeholder={it.preferences.lifeStagePlaceholder}
              items={LIFE_STAGE_ITEMS}
              selectedKey={field.value ?? null}
              onSelectionChange={(key) => {
                field.onChange(lifeStageOf(key));
              }}
            />
          )}
        />

        <Controller
          control={control}
          name="avoidIngredientCategories"
          render={({ field }) => (
            <fieldset className="nvw-Preferences-fieldset">
              <legend className="nvw-Screen-sectionTitle">
                {it.preferences.avoidTitle}
              </legend>
              <div className="nvw-Preferences-grid">
                {INGREDIENT_CATEGORIES.map((category) => (
                  <Checkbox
                    key={category}
                    label={translate.ingredientCategory(category)}
                    isSelected={field.value.includes(category)}
                    onChange={(isSelected) => {
                      const current: readonly IngredientCategory[] =
                        field.value;
                      field.onChange(
                        isSelected
                          ? [...current, category]
                          : current.filter((kept) => kept !== category),
                      );
                    }}
                  />
                ))}
              </div>
            </fieldset>
          )}
        />

        <Controller
          control={control}
          name="avoidAdditiveRiskAbove"
          render={({ field }) => (
            <Select
              label={it.preferences.riskLabel}
              placeholder={it.preferences.riskPlaceholder}
              items={ADDITIVE_RISK_ITEMS}
              selectedKey={field.value ?? null}
              onSelectionChange={(key) => {
                field.onChange(riskOf(key));
              }}
            />
          )}
        />

        <div className="nvw-Screen-actions">
          <Button type="submit" variant="primary" isPending={isSaving}>
            {it.preferences.save}
          </Button>
        </div>
      </form>
    </>
  );
}
