/**
 * La coda delle proposte di modifica, dentro il pannello.
 *
 * The twin of the web's `AdminReviewEditQueue`, and like it it decides nothing:
 * the queue, approving, rejecting with its reason and the comparison between
 * what the evaluation says now and what the proposal would make it say are
 * `useAdminReviewEditQueue`, `useReviewEditDecisionForm` and
 * `reviewEditComparison` of business-logic. This file mounts them.
 *
 * The one deliberate difference is the drawing: a three-column table is a
 * pointer idea, so here each difference is a block — «adesso» above, «come
 * sarebbe» below — which is why the comparison gives back keys and numbers
 * instead of a row of sentences. Same answer, two shapes.
 */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Skeleton,
  TextArea,
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import {
  reviewEditComparison,
  useAdminReviewEditQueue,
  useProductEvaluation,
  useReviewEditDecisionForm,
  type ReviewEditComparisonRow,
} from "@nutrevo/business-logic";
import type { ReviewEdit } from "@nutrevo/contracts";
import { formatDateTime, formatNumber, it, translate } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";
import { DefinitionRow, Paragraph, Section } from "./Screen";

export function AdminReviewEditQueue() {
  const { items, approve, pendingIds, isLoading } = useAdminReviewEditQueue();

  return (
    <View style={styles.stack}>
      {isLoading ? (
        <Skeleton shape="block" lines={4} label={it.admin.loading} />
      ) : items.length === 0 ? (
        <EmptyState
          title={it.admin.emptyTitle}
          description={it.admin.emptyDescription}
        />
      ) : (
        items.map((item) => (
          <ReviewEditRow
            key={item.id}
            reviewEdit={item}
            isDeciding={pendingIds.includes(item.id)}
            onApprove={() => {
              approve(item.id);
            }}
          />
        ))
      )}
    </View>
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
  const navigation = useAppNavigation();
  const { evaluation } = useProductEvaluation(reviewEdit.productId);
  const [isRejecting, setIsRejecting] = useState(false);
  const rows = reviewEditComparison(reviewEdit, evaluation);

  return (
    <Card as="article" padding="lg" elevation="sm">
      <View style={styles.stack}>
        <Button
          variant="ghost"
          onPress={() => {
            navigation.navigate("Product", { productId: reviewEdit.productId });
          }}
        >
          {it.admin.openProduct}
        </Button>
        <DefinitionRow
          label={it.admin.proposedBy}
          value={reviewEdit.proposedBy}
        />
        <DefinitionRow
          label={it.admin.proposedAt}
          value={formatDateTime(reviewEdit.createdAt)}
        />

        <Section title={it.admin.rationaleTitle}>
          <Paragraph>{reviewEdit.rationale}</Paragraph>
        </Section>

        <Section title={it.admin.changesTitle}>
          {rows.map((row) => {
            const words = wordsOf(row);
            return (
              <View key={row.key} style={styles.stack}>
                <Paragraph>{words.label}</Paragraph>
                <DefinitionRow
                  label={it.admin.currentTitle}
                  value={words.current}
                />
                <DefinitionRow
                  label={it.admin.proposedTitle}
                  value={words.proposed}
                />
              </View>
            );
          })}
        </Section>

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
      </View>

      <RejectSheet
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

/** Il motivo di un rifiuto, con la soglia che il contratto impone. */
function RejectSheet({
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

  return (
    <Dialog
      heading={it.admin.rejectDialogTitle}
      isOpen={isOpen}
      isDismissable
      onOpenChange={onOpenChange}
    >
      <View style={styles.stack}>
        <Paragraph tone="muted">{it.admin.rejectDescription}</Paragraph>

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

        <Button
          variant="primary"
          isPending={isSubmitting}
          onPress={() => {
            void onSubmit();
          }}
        >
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
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
});
