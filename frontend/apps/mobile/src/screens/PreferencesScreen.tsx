/**
 * Preferenze alimentari — what the reader wants kept out of what we show them.
 *
 * Preferences filter and sort; they never touch a score, which is why nothing
 * here reads `scoring.ts`.
 *
 * The form is `useDietaryPreferencesForm` of business-logic — the same hook the
 * web mounts: react-hook-form with the contract's own schema, the current
 * preferences filled in when they arrive, and a refused `422` landing under the
 * field it is about. What is left here is only the drawing.
 *
 * `RequireAuth` wraps the body: the hook reads `/api/me/preferences` on mount.
 * «Profilo» only draws the way in here with a session, so a guest who arrives
 * all the same came by deep link, and is taken to the sign-in screen.
 */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import {
  Alert,
  Button,
  Checkbox,
  Select,
  Skeleton,
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import {
  additiveRiskOf,
  lifeStageOf,
  speciesOf,
  useDietaryPreferencesForm,
} from "@nutrevo/business-logic";
import { INGREDIENT_CATEGORIES } from "@nutrevo/contracts";
import type { IngredientCategory } from "@nutrevo/contracts";
import { it, translate } from "../i18n/it";
import {
  ADDITIVE_RISK_ITEMS,
  LIFE_STAGE_ITEMS,
  SPECIES_ITEMS,
} from "../i18n/options";
import { RequireAuth } from "../shell/guards";
import { Screen, ScreenHeader, Section } from "../components/Screen";

export function PreferencesScreen() {
  return <RequireAuth>{() => <PreferencesForm />}</RequireAuth>;
}

function PreferencesForm() {
  const [isSaved, setIsSaved] = useState(false);

  const { control, onSubmit, isLoading, isSubmitting } =
    useDietaryPreferencesForm({
      onDone: () => {
        setIsSaved(true);
      },
    });

  if (isLoading) {
    return (
      <Screen>
        <Skeleton shape="block" lines={4} label={it.preferences.loading} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title={it.preferences.title}
        description={it.preferences.description}
      />

      {isSaved ? (
        <Alert tone="success" title={it.preferences.savedTitle} />
      ) : null}

      <View style={styles.form}>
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
            <Section title={it.preferences.avoidTitle}>
              {INGREDIENT_CATEGORIES.map((category) => (
                <Checkbox
                  key={category}
                  label={translate.ingredientCategory(category)}
                  isSelected={field.value.includes(category)}
                  onChange={(isSelected) => {
                    const current: readonly IngredientCategory[] = field.value;
                    field.onChange(
                      isSelected
                        ? [...current, category]
                        : current.filter((kept) => kept !== category),
                    );
                  }}
                />
              ))}
            </Section>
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
                field.onChange(additiveRiskOf(key));
              }}
            />
          )}
        />

        <Button
          variant="primary"
          isPending={isSubmitting}
          onPress={() => {
            void onSubmit();
          }}
        >
          {it.preferences.save}
        </Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
