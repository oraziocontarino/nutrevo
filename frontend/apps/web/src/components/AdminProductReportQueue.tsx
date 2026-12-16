/**
 * La coda delle segnalazioni, dentro il pannello.
 *
 * Non decide niente. Il filtro, lo stato che la coda apre per prima, la presa in
 * carico e la chiusura con la sua nota stanno in `useAdminProductReportQueue` e
 * in `useProductReportDecisionForm` di business-logic: l'app gemella monta gli
 * stessi due hook con i componenti suoi, ed è l'unica cosa che impedisce alle
 * due versioni di divergere (CLAUDE.md, «Le superfici»).
 *
 * `openReportCount` compare qui e **solo** qui: sulla scheda pubblica sarebbe una
 * gogna, e tre segnalazioni di un concorrente affosserebbero un prodotto onesto.
 * Il contratto lo serve soltanto in questa risposta.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { Controller } from "react-hook-form";
import type { FormEvent } from "react";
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
} from "@nutrevo/design-system/web";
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
import { paths } from "../app/paths";
import "../screens/screens.css";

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
    <>
      <p className="nvw-Screen-text">{it.adminReports.description}</p>

      <div
        className="nvw-Screen-actions nvw-Screen-section"
        role="group"
        aria-label={it.adminReports.filterLabel}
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
      </div>

      {isLoading ? (
        <Skeleton shape="block" lines={4} label={it.adminReports.loading} />
      ) : items.length === 0 ? (
        <EmptyState
          title={it.adminReports.emptyTitle}
          description={it.adminReports.emptyDescription}
        />
      ) : (
        <ul className="nvw-Screen-list" aria-label={it.adminReports.queueLabel}>
          {items.map((line) => (
            <li key={line.report.id}>
              <ReportRow
                line={line}
                isDeciding={pendingIds.includes(line.report.id)}
                onTake={() => {
                  take(line.report.id);
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </>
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
  const { report, product, openReportCount } = line;
  const [isClosing, setIsClosing] = useState(false);
  const isOpen = isOpenProductReportStatus(report.status);

  return (
    <Card as="article" padding="lg" elevation="sm">
      <div className="nvw-Product-tags">
        <Badge label={translate.productReportStatus(report.status)} />
        <Badge
          label={`${it.adminReports.openCountLabel}: ${formatInteger(openReportCount)}`}
        />
      </div>

      <dl className="nvw-Screen-definitions">
        <dt>{it.adminReports.productLabel}</dt>
        <dd>
          <Link
            className="nvw-Product-link"
            to={paths.product(report.productId)}
          >
            {productTitle(product.brand, product.name)}
          </Link>
        </dd>
        <dt>{it.adminReports.reportedBy}</dt>
        <dd>{report.reportedBy}</dd>
        <dt>{it.adminReports.reportedAt}</dt>
        <dd>{formatDateTime(report.createdAt)}</dd>
        {report.decidedAt === undefined ? null : (
          <>
            <dt>{it.adminReports.decidedAt}</dt>
            <dd>{formatDateTime(report.decidedAt)}</dd>
          </>
        )}
      </dl>

      <h3 className="nvw-Screen-sectionTitle">
        {it.adminReports.commentTitle}
      </h3>
      <p className="nvw-Screen-text">{report.comment}</p>

      {report.adminNote === undefined ? null : (
        <>
          <h3 className="nvw-Screen-sectionTitle">
            {it.adminReports.adminNoteTitle}
          </h3>
          <p className="nvw-Screen-text">{report.adminNote}</p>
        </>
      )}

      {/*
       * Le azioni esistono solo finché la segnalazione è aperta: `open` non è
       * una transizione del contratto, e una riga chiusa non si riapre.
       */}
      {isOpen ? (
        <div className="nvw-Screen-actions nvw-Screen-section">
          <Link
            className="nvw-Product-link"
            to={paths.adminProduct(report.productId)}
          >
            {it.adminReports.editProduct}
          </Link>
          {report.status === "open" ? (
            <Button variant="secondary" isPending={isDeciding} onPress={onTake}>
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
        </div>
      ) : null}

      <CloseReportDialog
        reportId={report.id}
        isOpen={isClosing}
        onOpenChange={setIsClosing}
      />
    </Card>
  );
}

/**
 * La chiusura di una segnalazione: la transizione e la nota che deve
 * accompagnarla.
 *
 * Il modulo è `useProductReportDecisionForm`, quindi il pavimento di dieci
 * caratteri e la regola «chiudere richiede una nota» sono quelli del contratto,
 * non una copia scritta qui.
 */
function CloseReportDialog({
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

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    void onSubmit(event);
  };

  return (
    <Dialog
      heading={it.adminReports.closeDialogTitle}
      isOpen={isOpen}
      isDismissable
      onOpenChange={onOpenChange}
    >
      <form className="nvw-Screen-form" onSubmit={submit}>
        <p className="nvw-Screen-text">{it.adminReports.closeDescription}</p>

        <RadioGroup
          label={it.adminReports.statusLabel}
          value={transition}
          onChange={(value) => {
            // Solo le due chiusure sono in elenco: la scelta non può essere
            // altro, e il confronto lo dice invece di asserirlo.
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

        <div className="nvw-Screen-actions">
          <Button type="submit" variant="primary" isPending={isSubmitting}>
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
        </div>
      </form>
    </Dialog>
  );
}
