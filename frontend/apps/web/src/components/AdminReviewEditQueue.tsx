/**
 * La coda delle proposte di modifica, dentro il pannello.
 *
 * Non decide niente. La coda, l'approvazione, il rifiuto con la sua motivazione
 * e il confronto fra la valutazione attuale e quella proposta stanno in
 * `useAdminReviewEditQueue`, `useReviewEditDecisionForm` e `reviewEditComparison`
 * di business-logic: l'app gemella monta gli stessi tre e disegna le stesse
 * differenze in verticale invece che in tabella, ed è l'unica cosa che impedisce
 * alle due versioni di divergere (CLAUDE.md, «Le superfici»).
 *
 * Il confronto torna **chiavi e numeri, mai frasi**: le parole — il nome di un
 * criterio, quello di una segnalazione su un ingrediente, «Da aggiungere» — le
 * mette qui `@nutrevo/i18n`, che è il solo posto in cui esistono.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { Controller } from "react-hook-form";
import type { FormEvent } from "react";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Skeleton,
  TextArea,
} from "@nutrevo/design-system/web";
import {
  reviewEditComparison,
  useAdminReviewEditQueue,
  useProductEvaluation,
  useReviewEditDecisionForm,
  type ReviewEditComparisonRow,
} from "@nutrevo/business-logic";
import type { ReviewEdit } from "@nutrevo/contracts";
import { formatDateTime, formatNumber, it, translate } from "../i18n/it";
import { paths } from "../app/paths";
import "../screens/screens.css";
import "../screens/ProductScreen.css";

export function AdminReviewEditQueue() {
  const { items, approve, pendingIds, isLoading } = useAdminReviewEditQueue();

  if (isLoading) {
    return <Skeleton shape="block" lines={4} label={it.admin.loading} />;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title={it.admin.emptyTitle}
        description={it.admin.emptyDescription}
      />
    );
  }

  return (
    <ul className="nvw-Screen-list" aria-label={it.admin.queueLabel}>
      {items.map((item) => (
        <li key={item.id}>
          <ReviewEditRow
            reviewEdit={item}
            isDeciding={pendingIds.includes(item.id)}
            onApprove={() => {
              approve(item.id);
            }}
          />
        </li>
      ))}
    </ul>
  );
}

function ReviewEditRow({
  reviewEdit,
  isDeciding,
  onApprove,
}: {
  readonly reviewEdit: ReviewEdit;
  readonly isDeciding: boolean;
  readonly onApprove: () => void;
}) {
  const { evaluation } = useProductEvaluation(reviewEdit.productId);
  const [isRejecting, setIsRejecting] = useState(false);
  const rows = reviewEditComparison(reviewEdit, evaluation);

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
          {rows.map((row) => {
            const words = wordsOf(row);
            return (
              <tr key={row.key}>
                <th scope="row">{words.label}</th>
                <td>{words.current}</td>
                <td>{words.proposed}</td>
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
        reviewEditId={reviewEdit.id}
        isOpen={isRejecting}
        onOpenChange={setIsRejecting}
      />
    </Card>
  );
}

/** Le parole di una differenza. Le chiavi arrivano dal confronto, le frasi da qui. */
function wordsOf(row: ReviewEditComparisonRow): {
  label: string;
  current: string;
  proposed: string;
} {
  const unknown = it.product.constituents.undeclared;

  switch (row.field) {
    case "rationale":
      return {
        label: it.admin.changeRationale,
        current: row.current ?? unknown,
        proposed: row.proposed,
      };
    case "criterionScore":
      return {
        label: `${it.admin.changeCriterion} — ${translate.criterion(row.criterion)}`,
        current:
          row.current === undefined ? unknown : formatNumber(row.current),
        proposed: formatNumber(row.proposed),
      };
    case "flag":
      return {
        label: `${it.admin.changeFlag} — ${row.ingredientName}`,
        current: row.isPresent ? translate.ingredientFlag(row.code) : unknown,
        proposed: `${row.action === "add" ? it.admin.flagAdd : it.admin.flagRemove}: ${translate.ingredientFlag(row.code)}`,
      };
    case "recipe":
      return {
        label: it.admin.changeRecipe,
        current: unknown,
        proposed: `${formatNumber(row.proposedIngredientCount)} ${it.admin.recipeIngredients}`,
      };
  }
}

/**
 * Il motivo di un rifiuto: `useReviewEditDecisionForm`, che valida con lo schema
 * del contratto, così la soglia dei dieci caratteri è quella che la rotta impone
 * e non una copia.
 */
function RejectDialog({
  reviewEditId,
  isOpen,
  onOpenChange,
}: {
  readonly reviewEditId: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
}) {
  const { control, onSubmit, isSubmitting } = useReviewEditDecisionForm(
    reviewEditId,
    {
      onDone: () => {
        onOpenChange(false);
      },
    },
  );

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    void onSubmit(event);
  };

  return (
    <Dialog
      heading={it.admin.rejectDialogTitle}
      isOpen={isOpen}
      isDismissable
      onOpenChange={onOpenChange}
    >
      <form className="nvw-Screen-form" onSubmit={submit}>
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
          <Button type="submit" variant="primary" isPending={isSubmitting}>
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
