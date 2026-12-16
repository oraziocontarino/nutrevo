/**
 * «Segnala un errore nel prodotto» — reporting the data, not the grade.
 *
 * The twin of the web's `ProductReportDialog`: the same hook,
 * `useProductReportForm`, and the same words. It sits next to `ReviewEditSheet`
 * and is not the same thing — a proposal argues with the evaluation, a report
 * says something about the product and leaves a sentence.
 *
 * Nothing here promises an intervention: the success sentence says the report
 * arrived and that somebody will read it, and stops.
 */
import { StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import { Alert, Button, Dialog, TextArea } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useProductReportForm } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { Paragraph } from "./Screen";

export type ProductReportSheetProps = {
  readonly productId: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
};

export function ProductReportSheet({
  productId,
  isOpen,
  onOpenChange,
}: ProductReportSheetProps) {
  const { control, onSubmit, outcome, restart, isSubmitting } =
    useProductReportForm(productId);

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
        <View style={styles.form}>
          <Paragraph tone="muted">{it.productReport.description}</Paragraph>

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

          <Button
            variant="primary"
            isPending={isSubmitting}
            onPress={() => {
              // React Native has no form element to submit: the button calls
              // react-hook-form's `handleSubmit`, which validates with the
              // contract's schema.
              void onSubmit();
            }}
          >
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
        </View>
      )}
    </Dialog>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
