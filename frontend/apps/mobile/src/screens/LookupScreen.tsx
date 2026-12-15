/**
 * Ricerca assistita — the screen the whole lookup path exists for.
 *
 * `useProductLookupForm` is both halves at once: the form (react-hook-form plus
 * the contract's schema) and the lookup it starts, with its polling. The screen
 * shows the form while nothing has been asked, and hands the state to
 * `LookupPanel` from the moment it has — including the `pending` wait, which is
 * long because reading the web is long.
 *
 * The same hook as the web's `LookupScreen`. What differs is the two words
 * around it: the route parameter instead of a query string, and a button instead
 * of a `<form>` — React Native has no form element to submit.
 */
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Button, Select, TextField } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useProductLookupForm } from "@nutrevo/business-logic";
import { SPECIES_ITEMS } from "../i18n/options";
import { it } from "../i18n/it";
import type { RootStackParamList } from "../shell/routes";
import { LookupPanel } from "../components/LookupPanel";
import { Screen, ScreenHeader } from "../components/Screen";

type Props = NativeStackScreenProps<RootStackParamList, "Lookup">;

export function LookupScreen({ route }: Props) {
  const initialQuery = route.params?.query ?? "";
  const { control, onSubmit, setValue, reset, state, isSubmitting } =
    useProductLookupForm();

  // Carries over what was typed on the search screen, once.
  useEffect(() => {
    if (initialQuery !== "") {
      setValue("query", initialQuery);
    }
  }, [initialQuery, setValue]);

  return (
    <Screen>
      <ScreenHeader title={it.lookup.title} />

      {state.status === "idle" ? (
        <View style={styles.form}>
          <Controller
            control={control}
            name="query"
            render={({ field, fieldState }) => (
              <TextField
                label={it.lookup.formQueryLabel}
                placeholder={it.lookup.formQueryPlaceholder}
                value={field.value ?? ""}
                onChange={field.onChange}
                isInvalid={fieldState.invalid}
                {...(fieldState.error?.message === undefined
                  ? {}
                  : { errorMessage: fieldState.error.message })}
              />
            )}
          />

          <Controller
            control={control}
            name="barcode"
            render={({ field, fieldState }) => (
              <TextField
                label={it.lookup.formBarcodeLabel}
                type="tel"
                value={field.value ?? ""}
                onChange={field.onChange}
                isInvalid={fieldState.invalid}
                {...(fieldState.error?.message === undefined
                  ? {}
                  : { errorMessage: fieldState.error.message })}
              />
            )}
          />

          <Controller
            control={control}
            name="species"
            render={({ field, fieldState }) => (
              <Select
                label={it.lookup.formSpeciesLabel}
                placeholder={it.lookup.speciesPlaceholder}
                items={SPECIES_ITEMS}
                selectedKey={field.value ?? null}
                onSelectionChange={(key) => {
                  field.onChange(key ?? undefined);
                }}
                isInvalid={fieldState.invalid}
                {...(fieldState.error?.message === undefined
                  ? {}
                  : { errorMessage: fieldState.error.message })}
              />
            )}
          />

          <Button
            variant="primary"
            isPending={isSubmitting}
            onPress={() => {
              // `onSubmit` is react-hook-form's `handleSubmit`: validating is
              // its job, not the screen's.
              void onSubmit();
            }}
          >
            {it.lookup.submit}
          </Button>
        </View>
      ) : (
        <LookupPanel state={state} onReset={reset} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
