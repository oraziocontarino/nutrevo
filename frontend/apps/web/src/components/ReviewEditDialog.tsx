/**
 * «Un problema con questo prodotto?» — proposing a change to an evaluation.
 *
 * The form is `useReviewEditForm` of business-logic: the schema is the contract's,
 * the submit is already stitched onto the mutation, and a `422` lands under the
 * field it belongs to. The screen only binds the fields and says, in Italian, what
 * each one is — no validation, no submit of its own.
 *
 * `changes` is the contract's repeated field, and it is the form that holds it:
 * the radio picks which **kind** of change is being written, which is interface
 * state and not a value of the request, and `setValue` writes the discriminant so
 * the fields underneath bind to `changes.0.…` through `control`.
 */
import { useCallback, useEffect, useState } from "react";
import { Controller } from "react-hook-form";
import type { FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  Radio,
  RadioGroup,
  Select,
  TextArea,
  TextField,
} from "@nutrevo/design-system/web";
import { useReviewEditForm } from "@nutrevo/business-logic";
import { ScoreCriterionSchema } from "@nutrevo/contracts";
import type { ScoreCriterion } from "@nutrevo/contracts";
import { CRITERION_ITEMS } from "../i18n/options";
import { it } from "../i18n/it";
import "../screens/screens.css";

type ChangeKind = "rationale" | "criterionScore";

/** A key of a `Select` back to a criterion of the contract. Parsed, never asserted. */
function criterionOf(value: string | null): ScoreCriterion | null {
  const parsed = ScoreCriterionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export type ReviewEditDialogProps = {
  readonly evaluationId: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
};

export function ReviewEditDialog({
  evaluationId,
  isOpen,
  onOpenChange,
}: ReviewEditDialogProps) {
  const [isSent, setIsSent] = useState(false);
  const [kind, setKind] = useState<ChangeKind>("rationale");

  const { control, onSubmit, setValue, isSubmitting } = useReviewEditForm(
    evaluationId,
    {
      onDone: () => {
        setIsSent(true);
      },
    },
  );

  // The discriminant of the repeated field, written by the form itself: the radio
  // says which variant is being filled in, `setValue` makes the form hold it.
  useEffect(() => {
    setValue(
      "changes",
      kind === "rationale"
        ? [{ field: "rationale", rationale: "" }]
        : [
            {
              field: "criterionScore",
              criterion: "ingredientQuality",
              score: 0,
            },
          ],
    );
  }, [kind, setValue]);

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
        <form className="nvw-Screen-form" onSubmit={submit}>
          <p className="nvw-Screen-text">{it.reviewEdit.description}</p>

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
            value={kind}
            onChange={(value) => {
              setKind(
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

          {kind === "rationale" ? (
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

          <div className="nvw-Screen-actions">
            <Button type="submit" variant="primary" isPending={isSubmitting}>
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
          </div>
        </form>
      )}
    </Dialog>
  );
}
