/**
 * La coda delle segnalazioni, dentro il pannello.
 *
 * The twin of the web's `AdminProductReportQueue`, and like it it decides
 * nothing: the filter, the state the queue opens on, taking a report in charge
 * and closing it with its note are `useAdminProductReportQueue` and
 * `useProductReportDecisionForm` of business-logic. This file mounts them.
 *
 * `openReportCount` appears here and only here: on the public sheet it would be
 * a pillory.
 */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  FilterChip,
  Radio,
  RadioGroup,
  Skeleton,
  TextArea,
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import {
  isOpenProductReportStatus,
  type AdminProductReport,
  type ProductReportStatus,
  type ProductReportTransition,
} from "@nutrevo/contracts";
import {
  useAdminProductReportQueue,
  useProductReportDecisionForm,
} from "@nutrevo/business-logic";
import {
  formatDateTime,
  formatInteger,
  it,
  productTitle,
  translate,
} from "../i18n/it";
import { useAppNavigation } from "../shell/routes";
import { DefinitionRow, Paragraph, Section } from "./Screen";

export function AdminProductReportQueue() {
  const {
    items,
    status,
    setStatus,
    statusOptions,
    take,
    pendingIds,
    isLoading,
  } = useAdminProductReportQueue();

  return (
    <View style={styles.stack}>
      <Paragraph tone="muted">{it.adminReports.description}</Paragraph>

      <View
        style={styles.chips}
        accessibilityRole="radiogroup"
        accessibilityLabel={it.adminReports.filterLabel}
      >
        <FilterChip
          label={it.adminReports.filterAll}
          isSelected={status === undefined}
          onChange={() => {
            setStatus(undefined);
          }}
        />
        {statusOptions.map((value: ProductReportStatus) => (
          <FilterChip
            key={value}
            label={translate.productReportStatus(value)}
            isSelected={status === value}
            onChange={() => {
              setStatus(value);
            }}
          />
        ))}
      </View>

      {isLoading ? (
        <Skeleton shape="block" lines={4} label={it.adminReports.loading} />
      ) : items.length === 0 ? (
        <EmptyState
          title={it.adminReports.emptyTitle}
          description={it.adminReports.emptyDescription}
        />
      ) : (
        items.map((line) => (
          <ReportRow
            key={line.report.id}
            line={line}
            isDeciding={pendingIds.includes(line.report.id)}
            onTake={() => {
              take(line.report.id);
            }}
          />
        ))
      )}
    </View>
  );
}

function ReportRow({
  line,
  isDeciding,
  onTake,
}: {
  readonly line: AdminProductReport;
  readonly isDeciding: boolean;
  readonly onTake: () => void;
}) {
  const navigation = useAppNavigation();
  const { report, product, openReportCount } = line;
  const [isClosing, setIsClosing] = useState(false);
  const isOpen = isOpenProductReportStatus(report.status);

  return (
    <Card as="article" padding="lg" elevation="sm">
      <View style={styles.stack}>
        <View style={styles.chips}>
          <Badge label={translate.productReportStatus(report.status)} />
          <Badge
            label={`${it.adminReports.openCountLabel}: ${formatInteger(openReportCount)}`}
          />
        </View>

        <Button
          variant="ghost"
          onPress={() => {
            navigation.navigate("Product", { productId: report.productId });
          }}
        >
          {productTitle(product.brand, product.name)}
        </Button>
        <DefinitionRow
          label={it.adminReports.reportedBy}
          value={report.reportedBy}
        />
        <DefinitionRow
          label={it.adminReports.reportedAt}
          value={formatDateTime(report.createdAt)}
        />
        {report.decidedAt === undefined ? null : (
          <DefinitionRow
            label={it.adminReports.decidedAt}
            value={formatDateTime(report.decidedAt)}
          />
        )}

        <Section title={it.adminReports.commentTitle}>
          <Paragraph>{report.comment}</Paragraph>
        </Section>

        {report.adminNote === undefined ? null : (
          <Section title={it.adminReports.adminNoteTitle}>
            <Paragraph>{report.adminNote}</Paragraph>
          </Section>
        )}

        {/* Actions exist only while the report is open: a closed one stays closed. */}
        {isOpen ? (
          <View style={styles.stack}>
            <Button
              variant="secondary"
              onPress={() => {
                navigation.navigate("AdminProduct", {
                  productId: report.productId,
                });
              }}
            >
              {it.adminReports.editProduct}
            </Button>
            {report.status === "open" ? (
              <Button
                variant="secondary"
                isPending={isDeciding}
                onPress={onTake}
              >
                {translate.productReportTransition("in_review")}
              </Button>
            ) : null}
            <Button
              variant="primary"
              isPending={isDeciding}
              onPress={() => {
                setIsClosing(true);
              }}
            >
              {it.adminReports.confirmClose}
            </Button>
          </View>
        ) : null}
      </View>

      <CloseReportSheet
        reportId={report.id}
        isOpen={isClosing}
        onOpenChange={setIsClosing}
      />
    </Card>
  );
}

/** Closing a report: the transition and the note that has to go with it. */
function CloseReportSheet({
  reportId,
  isOpen,
  onOpenChange,
}: {
  readonly reportId: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
}) {
  const {
    control,
    onSubmit,
    transition,
    setTransition,
    transitionOptions,
    isSubmitting,
  } = useProductReportDecisionForm(reportId, {
    onDone: () => {
      onOpenChange(false);
    },
  });

  return (
    <Dialog
      heading={it.adminReports.closeDialogTitle}
      isOpen={isOpen}
      isDismissable
      onOpenChange={onOpenChange}
    >
      <View style={styles.stack}>
        <Paragraph tone="muted">{it.adminReports.closeDescription}</Paragraph>

        <RadioGroup
          label={it.adminReports.statusLabel}
          value={transition}
          onChange={(value) => {
            // Only the two closures are listed: the choice cannot be anything
            // else, and the comparison says so instead of asserting it.
            const chosen = transitionOptions.find(
              (option: ProductReportTransition) => option === value,
            );
            if (chosen !== undefined) {
              setTransition(chosen);
            }
          }}
        >
          {transitionOptions.map((option: ProductReportTransition) => (
            <Radio
              key={option}
              value={option}
              label={translate.productReportTransition(option)}
            />
          ))}
        </RadioGroup>

        <Controller
          control={control}
          name="note"
          render={({ field, fieldState }) => (
            <TextArea
              label={it.adminReports.noteLabel}
              rows={3}
              value={field.value ?? ""}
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
          {it.adminReports.confirmClose}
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
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
});
