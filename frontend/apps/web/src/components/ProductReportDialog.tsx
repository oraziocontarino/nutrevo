/**
 * «Segnala un errore nel prodotto» — reporting the data, not the grade.
 *
 * It sits next to `ReviewEditDialog` and is deliberately not the same thing: a
 * proposal argues with the *evaluation* and carries the fields it would change,
 * a report says something about the *product* and leaves a sentence. The
 * contracts keep them apart, so the two dialogs do too, and the words of each
 * say which is which.
 *
 * Everything that decides anything is in `useProductReportForm` of
 * business-logic — the schema, the submit, the `409` that means «already
 * reported» — because the mobile twin mounts the same hook. This screen binds a
 * field and says, in Italian, what the outcome was.
 *
 * **Nothing here promises an intervention.** The sentence of `sentDescription`
 * says the report arrived and that somebody will read it, and stops: whether
 * the product gets corrected is not a fact yet, and writing it as one would be
 * the lie `CLAUDE.md` forbids.
 */
import { useCallback } from "react";
import { Controller } from "react-hook-form";
import type { FormEvent } from "react";
import { Alert, Button, Dialog, TextArea } from "@nutrevo/design-system/web";
import { useProductReportForm } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import "../screens/screens.css";

export type ProductReportDialogProps = {
  readonly productId: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
};

export function ProductReportDialog({
  productId,
  isOpen,
  onOpenChange,
}: ProductReportDialogProps) {
  const { control, onSubmit, outcome, restart, isSubmitting } =
    useProductReportForm(productId);

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      // `onSubmit` is react-hook-form's `handleSubmit`: it prevents the default
      // and validates with the contract's schema.
      void onSubmit(event);
    },
    [onSubmit],
  );

  return (
    <Dialog
      heading={it.productReport.dialogTitle}
      isOpen={isOpen}
      isDismissable
      onOpenChange={(next) => {
        // Closing puts the form back to empty, so opening it again on another
        // day does not show yesterday's receipt.
        if (!next) {
          restart();
        }
        onOpenChange(next);
      }}
    >
      {outcome === "sent" ? (
        <Alert
          tone="success"
          title={it.productReport.sentTitle}
          description={it.productReport.sentDescription}
        />
      ) : outcome === "alreadyReported" ? (
        <Alert
          tone="info"
          title={it.productReport.alreadyTitle}
          description={it.productReport.alreadyDescription}
        />
      ) : (
        <form className="nvw-Screen-form" onSubmit={submit}>
          <p className="nvw-Screen-text">{it.productReport.description}</p>

          <Controller
            control={control}
            name="comment"
            render={({ field, fieldState }) => (
              <TextArea
                label={it.productReport.commentLabel}
                placeholder={it.productReport.commentPlaceholder}
                rows={4}
                value={field.value}
                onChange={field.onChange}
                isRequired
                isInvalid={fieldState.invalid}
                {...(fieldState.error?.message === undefined
                  ? {}
                  : { errorMessage: fieldState.error.message })}
              />
            )}
          />

          <div className="nvw-Screen-actions">
            <Button type="submit" variant="primary" isPending={isSubmitting}>
              {it.productReport.submit}
            </Button>
            <Button
              variant="secondary"
              onPress={() => {
                onOpenChange(false);
              }}
            >
              {it.app.cancel}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
