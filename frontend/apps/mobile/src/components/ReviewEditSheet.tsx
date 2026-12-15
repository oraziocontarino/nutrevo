/**
 * «Un problema con questo prodotto?» — proposing a change to an evaluation.
 *
 * The form is `useReviewEditForm` of business-logic, the **same hook** the web
 * mounts: the schema is the contract's, the submit is already stitched onto the
 * mutation, and a `422` lands under the field it belongs to. This file binds the
 * fields and says, in Italian, what each one is — no validation, no submit of its
 * own. If anything here started to look like logic, it belonged in the hook.
 *
 * `changes` is the contract's repeated field, and it is the form that holds it:
 * the radio picks which **kind** of change is being written, which is interface
 * state and not a value of the request. That choice and the discriminant it
 * writes live in `useReviewEditForm` — `changeKind` / `setChangeKind` — because
 * both apps made it identically; here the radio only switches it, and the fields
 * underneath bind to `changes.0.…` through `control`.
 */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import {
  Alert,
  Button,
  Dialog,
  Radio,
  RadioGroup,
  Select,
  TextArea,
  TextField,
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { criterionOf, useReviewEditForm } from "@nutrevo/business-logic";
import { CRITERION_ITEMS } from "../i18n/options";
import { it } from "../i18n/it";
import { Paragraph } from "./Screen";

export type ReviewEditSheetProps = {
  readonly evaluationId: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
};

export function ReviewEditSheet({
  evaluationId,
  isOpen,
  onOpenChange,
}: ReviewEditSheetProps) {
  const [isSent, setIsSent] = useState(false);

  // The discriminant of the repeated field lives in the hook, with the effect that
  // writes it: the radio only says which variant is being filled in.
  const { control, onSubmit, changeKind, setChangeKind, isSubmitting } =
    useReviewEditForm(evaluationId, {
      onDone: () => {
        setIsSent(true);
      },
    });

  return (
    <Dialog
      heading={it.reviewEdit.dialogTitle}
      isOpen={isOpen}
      isDismissable
      onOpenChange={(next) => {
        if (!next) {
          setIsSent(false);
        }
        onOpenChange(next);
      }}
    >
      {isSent ? (
        <Alert
          tone="success"
          title={it.reviewEdit.sentTitle}
          description={it.reviewEdit.sentDescription}
        />
      ) : (
        <View style={styles.form}>
          <Paragraph tone="muted">{it.reviewEdit.description}</Paragraph>

          <Controller
            control={control}
            name="rationale"
            render={({ field, fieldState }) => (
              <TextArea
                label={it.reviewEdit.rationaleLabel}
                placeholder={it.reviewEdit.rationalePlaceholder}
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

          <RadioGroup
            label={it.reviewEdit.changeTypeLabel}
            value={changeKind}
            onChange={(value) => {
              setChangeKind(
                value === "criterionScore" ? "criterionScore" : "rationale",
              );
            }}
          >
            <Radio value="rationale" label={it.reviewEdit.changeRationale} />
            <Radio
              value="criterionScore"
              label={it.reviewEdit.changeCriterion}
            />
          </RadioGroup>

          {changeKind === "rationale" ? (
            <Controller
              control={control}
              name="changes.0.rationale"
              render={({ field, fieldState }) => (
                <TextArea
                  label={it.reviewEdit.newRationaleLabel}
                  rows={4}
                  value={typeof field.value === "string" ? field.value : ""}
                  onChange={field.onChange}
                  isRequired
                  isInvalid={fieldState.invalid}
                  {...(fieldState.error?.message === undefined
                    ? {}
                    : { errorMessage: fieldState.error.message })}
                />
              )}
            />
          ) : (
            <>
              <Controller
                control={control}
                name="changes.0.criterion"
                render={({ field, fieldState }) => (
                  <Select
                    label={it.reviewEdit.criterionLabel}
                    placeholder={it.reviewEdit.criterionPlaceholder}
                    items={CRITERION_ITEMS}
                    selectedKey={
                      typeof field.value === "string" ? field.value : null
                    }
                    onSelectionChange={(key) => {
                      field.onChange(criterionOf(key));
                    }}
                    isRequired
                    isInvalid={fieldState.invalid}
                    {...(fieldState.error?.message === undefined
                      ? {}
                      : { errorMessage: fieldState.error.message })}
                  />
                )}
              />
              <Controller
                control={control}
                name="changes.0.score"
                render={({ field, fieldState }) => (
                  <TextField
                    label={it.reviewEdit.scoreLabel}
                    type="tel"
                    value={
                      typeof field.value === "number" ? String(field.value) : ""
                    }
                    onChange={(value) => {
                      const parsed = Number.parseFloat(value);
                      // What the contract refuses, the resolver says under the
                      // field: nothing is normalised away here.
                      field.onChange(Number.isNaN(parsed) ? value : parsed);
                    }}
                    isRequired
                    isInvalid={fieldState.invalid}
                    {...(fieldState.error?.message === undefined
                      ? {}
                      : { errorMessage: fieldState.error.message })}
                  />
                )}
              />
            </>
          )}

          <Button
            variant="primary"
            isPending={isSubmitting}
            onPress={() => {
              // `onSubmit` is react-hook-form's `handleSubmit`: validating with
              // the contract's schema is its job, not this screen's. React Native
              // has no form element to submit, so the button calls it.
              void onSubmit();
            }}
          >
            {it.reviewEdit.submit}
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
