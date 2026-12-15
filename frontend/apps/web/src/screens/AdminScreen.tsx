/**
 * Pannello di amministrazione — web only, behind the role guard.
 *
 * The queue is `useAdminReviewEditQueue`: the `pending` proposals, with approve
 * and reject and the identifiers still waiting for an answer. Next to each
 * proposal the current evaluation is read with `useProductEvaluation`, so the two
 * can be set side by side: what the evaluation says now, and what the proposal
 * would make it say.
 *
 * The reason of a rejection is at least ten characters, and that rule is the
 * contract's: the form validates with `RejectReviewEditRequestSchema`, not with a
 * length written here. This form stays in the app on purpose — the administration
 * panel has no mobile twin, so there is nothing to share it with.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Skeleton,
  TextArea,
} from "@nutrevo/design-system/web";
import {
  useAdminReviewEditQueue,
  useProductEvaluation,
} from "@nutrevo/business-logic";
import { RejectReviewEditRequestSchema } from "@nutrevo/contracts";
import type {
  Evaluation,
  RejectReviewEditRequest,
  ReviewEdit,
  ReviewEditChange,
} from "@nutrevo/contracts";
import { formatDateTime, formatNumber, it, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";
import "./ProductScreen.css";

export function AdminScreen() {
  const { items, approve, reject, pendingIds, isLoading } =
    useAdminReviewEditQueue();

  return (
    <>
      <ScreenHeader title={it.admin.title} description={it.admin.description} />

      {isLoading ? (
        <Skeleton shape="block" lines={4} label={it.admin.loading} />
      ) : items.length === 0 ? (
        <EmptyState
          title={it.admin.emptyTitle}
          description={it.admin.emptyDescription}
        />
      ) : (
        <ul className="nvw-Screen-list" aria-label={it.admin.queueLabel}>
          {items.map((item) => (
            <li key={item.id}>
              <ReviewEditRow
                reviewEdit={item}
                isDeciding={pendingIds.includes(item.id)}
                onApprove={() => {
                  approve(item.id);
                }}
                onReject={(reason) => {
                  reject(item.id, reason);
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ReviewEditRow({
  reviewEdit,
  isDeciding,
  onApprove,
  onReject,
}: {
  readonly reviewEdit: ReviewEdit;
  readonly isDeciding: boolean;
  readonly onApprove: () => void;
  readonly onReject: (reason: string) => void;
}) {
  const { evaluation } = useProductEvaluation(reviewEdit.productId);
  const [isRejecting, setIsRejecting] = useState(false);

  return (
    <Card as="article" padding="lg" elevation="sm">
      <dl className="nvw-Screen-definitions">
        <dt>{it.admin.productLabel}</dt>
        <dd>
          <Link
            className="nvw-Product-link"
            to={paths.product(reviewEdit.productId)}
          >
            {it.admin.openProduct}
          </Link>
        </dd>
        <dt>{it.admin.proposedBy}</dt>
        <dd>{reviewEdit.proposedBy}</dd>
        <dt>{it.admin.proposedAt}</dt>
        <dd>{formatDateTime(reviewEdit.createdAt)}</dd>
      </dl>

      <h3 className="nvw-Screen-sectionTitle">{it.admin.rationaleTitle}</h3>
      <p className="nvw-Screen-text">{reviewEdit.rationale}</p>

      <h3 className="nvw-Screen-sectionTitle">{it.admin.changesTitle}</h3>
      <table className="nvw-Screen-table">
        <thead>
          <tr>
            <th scope="col">{it.admin.changesTitle}</th>
            <th scope="col">{it.admin.currentTitle}</th>
            <th scope="col">{it.admin.proposedTitle}</th>
          </tr>
        </thead>
        <tbody>
          {reviewEdit.changes.map((change, index) => {
            const row = comparisonOf(change, evaluation);
            return (
              <tr key={`${change.field}-${String(index)}`}>
                <th scope="row">{row.label}</th>
                <td>{row.current}</td>
                <td>{row.proposed}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="nvw-Screen-actions nvw-Screen-section">
        <Button variant="primary" isPending={isDeciding} onPress={onApprove}>
          {it.admin.approve}
        </Button>
        <Button
          variant="secondary"
          isPending={isDeciding}
          onPress={() => {
            setIsRejecting(true);
          }}
        >
          {it.admin.reject}
        </Button>
      </div>

      <RejectDialog
        isOpen={isRejecting}
        onOpenChange={setIsRejecting}
        onConfirm={(reason) => {
          setIsRejecting(false);
          onReject(reason);
        }}
      />
    </Card>
  );
}

/** What the evaluation says now, and what the proposal would make it say. */
function comparisonOf(
  change: ReviewEditChange,
  evaluation: Evaluation | undefined,
): { label: string; current: string; proposed: string } {
  const unknown = it.product.constituents.undeclared;
  switch (change.field) {
    case "rationale":
      return {
        label: it.admin.changeRationale,
        current: evaluation?.rationale ?? unknown,
        proposed: change.rationale,
      };
    case "criterionScore": {
      const current = evaluation?.criteria.find(
        (criterion) => criterion.criterion === change.criterion,
      );
      return {
        label: `${it.admin.changeCriterion} — ${translate.criterion(change.criterion)}`,
        current: current === undefined ? unknown : formatNumber(current.score),
        proposed: formatNumber(change.score),
      };
    }
    case "flag":
      return {
        label: `${it.admin.changeFlag} — ${change.ingredientName}`,
        current:
          change.action === "add"
            ? unknown
            : translate.ingredientFlag(change.code),
        proposed:
          change.action === "add"
            ? `${it.admin.flagAdd}: ${translate.ingredientFlag(change.code)}`
            : `${it.admin.flagRemove}: ${translate.ingredientFlag(change.code)}`,
      };
    case "recipe":
      return {
        label: it.admin.changeRecipe,
        current: unknown,
        proposed: `${formatNumber(change.recipe.ingredients.length)} ${it.admin.recipeIngredients}`,
      };
  }
}

/**
 * The reason of a rejection: react-hook-form with the contract's own schema, so
 * the ten-character floor is the one the route enforces, not a copy of it.
 */
function RejectDialog({
  isOpen,
  onOpenChange,
  onConfirm,
}: {
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly onConfirm: (reason: string) => void;
}) {
  const { control, handleSubmit, reset } = useForm<RejectReviewEditRequest>({
    resolver: zodResolver(RejectReviewEditRequestSchema),
    mode: "onBlur",
    defaultValues: { reason: "" },
  });

  const onSubmit = handleSubmit((values) => {
    onConfirm(values.reason);
    reset();
  });

  return (
    <Dialog
      heading={it.admin.rejectDialogTitle}
      isOpen={isOpen}
      isDismissable
      onOpenChange={onOpenChange}
    >
      <form
        className="nvw-Screen-form"
        onSubmit={(event) => {
          void onSubmit(event);
        }}
      >
        <p className="nvw-Screen-text">{it.admin.rejectDescription}</p>
        <Controller
          control={control}
          name="reason"
          render={({ field, fieldState }) => (
            <TextArea
              label={it.admin.rejectReasonLabel}
              rows={3}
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
          <Button type="submit" variant="primary">
            {it.admin.rejectConfirm}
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
    </Dialog>
  );
}
