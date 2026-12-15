/**
 * Ricerca assistita — the screen the whole lookup path exists for.
 *
 * `useProductLookupForm` is both halves at once: the form (react-hook-form plus the
 * contract's schema) and the lookup it starts, with its polling. The screen shows
 * the form while nothing has been asked, and hands the state to `LookupPanel` from
 * the moment it has — including the `pending` wait, which is long because reading
 * the web is long.
 */
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Controller } from "react-hook-form";
import { Button, Select, TextField } from "@nutrevo/design-system/web";
import { useProductLookupForm } from "@nutrevo/business-logic";
import { SPECIES_ITEMS } from "../i18n/options";
import { it } from "../i18n/it";
import { paths } from "../app/paths";
import { LookupPanel } from "../components/LookupPanel";
import { BackLink, ScreenHeader } from "../components/ProductCard";
import "./screens.css";

export function LookupScreen() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const { control, onSubmit, setValue, reset, state, isSubmitting } =
    useProductLookupForm();

  // Carries over what was typed on the search screen, once.
  useEffect(() => {
    if (initialQuery !== "") {
      setValue("query", initialQuery);
    }
  }, [initialQuery, setValue]);

  return (
    <>
      <BackLink to={paths.search} label={it.lookup.backToSearch} />
      <ScreenHeader title={it.lookup.title} />

      {state.status === "idle" ? (
        <form
          className="nvw-Screen-form"
          onSubmit={(event) => {
            // `onSubmit` is react-hook-form's `handleSubmit`: it prevents the
            // default itself, and validating is its job, not the screen's.
            void onSubmit(event);
          }}
        >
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

          <div className="nvw-Screen-actions">
            <Button type="submit" variant="primary" isPending={isSubmitting}>
              {it.lookup.submit}
            </Button>
          </div>
        </form>
      ) : (
        <LookupPanel state={state} onReset={reset} />
      )}
    </>
  );
}
