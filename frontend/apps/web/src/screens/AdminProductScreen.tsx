/**
 * Correggere o ritirare un prodotto — dietro il guardiano del ruolo.
 *
 * Due azioni, e nessuna delle due decide qui.
 *
 * **La correzione** è `useProductEditForm`: il modulo valida con lo schema del
 * contratto, manda solo i campi che cambiano davvero, e soprattutto **ricalcola
 * il voto mentre si scrive**. Il calcolo non è un'approssimazione e non chiede
 * niente al server: `scoreRecipe` di `contracts/src/domain` è puro, quindi
 * l'hook esegue nel browser lo stesso motore che il backend eseguirà dopo il
 * salvataggio. L'amministratore vede che cambiare un ingrediente cambia un
 * giudizio prima di decidere di salvarlo, che è tutto il punto.
 *
 * **Il ritiro** è `useProductRetireForm`, che a sua volta monta
 * `useProductRetirement`: la conferma è un cancello dell'hook, non un `useState`
 * di questa schermata, perché l'app gemella monta lo stesso cancello. La
 * conferma dice **che cosa succede davvero** — il prodotto sparisce dal catalogo
 * per tutti — e chiede il motivo, che il backend scrive nella traccia: un ritiro
 * senza motivo è una traccia che non serve a niente.
 */
import { Controller, useFieldArray } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import type { FormEvent } from "react";
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ScoreDelta,
  Select,
  Skeleton,
  TextArea,
  TextField,
} from "@nutrevo/design-system/web";
import {
  ingredientLine,
  productCategoryOf,
  productFormOf,
  lifeStageOf,
  speciesOf,
  useProductEditForm,
  useProductRetireForm,
} from "@nutrevo/business-logic";
import {
  LIFE_STAGE_ITEMS,
  PRODUCT_CATEGORY_ITEMS,
  PRODUCT_FORM_ITEMS,
  SPECIES_ITEMS,
} from "../i18n/options";
import { it, productTitle, scoreAccessibleLabel, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { BackLink, ScreenHeader } from "../components/ProductCard";
import "./screens.css";
import "./ProductScreen.css";

export function AdminProductScreen() {
  const { productId } = useParams();
  const {
    control,
    onSubmit,
    product,
    preview,
    isChanged,
    isLoading,
    isSubmitting,
    isSaved,
  } = useProductEditForm(productId);

  const recipe = useFieldArray({ control, name: "changes.recipe.ingredients" });

  if (isLoading) {
    return <Skeleton shape="block" lines={6} label={it.adminProduct.loading} />;
  }

  if (productId === undefined || product === undefined) {
    return (
      <EmptyState
        title={it.product.notFoundTitle}
        description={it.product.notFoundDescription}
      />
    );
  }

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    void onSubmit(event);
  };

  return (
    <>
      <BackLink to={paths.admin} label={it.nav.admin} />
      <ScreenHeader
        title={productTitle(product.brand, product.name)}
        description={it.adminProduct.description}
      />

      {isSaved ? (
        <Alert
          tone="success"
          title={it.adminProduct.savedTitle}
          description={it.adminProduct.savedDescription}
        />
      ) : null}

      <form className="nvw-Screen-form" onSubmit={submit}>
        {/*
         * Il voto prima e dopo, in cima al modulo e non in fondo: è
         * l'informazione che deve arrivare *prima* della decisione di salvare.
         */}
        <section className="nvw-Screen-section">
          <h2 className="nvw-Screen-sectionTitle">
            {it.adminProduct.previewTitle}
          </h2>
          <p className="nvw-Screen-text">
            {it.adminProduct.previewDescription}
          </p>
          <Card padding="lg">
            {preview === undefined ? (
              <p className="nvw-Screen-text">
                {it.adminProduct.previewMissing}
              </p>
            ) : (
              <ScoreDelta
                before={{
                  score: preview.before.overallScore,
                  grade: preview.before.grade,
                  bandLabel: translate.band(preview.before.band),
                  caption: it.adminProduct.previewBefore,
                  accessibleLabel: scoreAccessibleLabel(
                    preview.before.overallScore,
                    preview.before.grade,
                    preview.before.band,
                  ),
                }}
                after={{
                  score: preview.after.overallScore,
                  grade: preview.after.grade,
                  bandLabel: translate.band(preview.after.band),
                  caption: it.adminProduct.previewAfter,
                  accessibleLabel: scoreAccessibleLabel(
                    preview.after.overallScore,
                    preview.after.grade,
                    preview.after.band,
                  ),
                }}
                isChanged={preview.isChanged}
                unchangedLabel={it.adminProduct.previewUnchanged}
                accessibleLabel={it.adminProduct.previewTitle}
              />
            )}
          </Card>
        </section>

        <section className="nvw-Screen-section">
          <h2 className="nvw-Screen-sectionTitle">
            {it.adminProduct.identityTitle}
          </h2>

          <Controller
            control={control}
            name="changes.brand"
            render={({ field, fieldState }) => (
              <TextField
                label={it.adminProduct.brandLabel}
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
            name="changes.name"
            render={({ field, fieldState }) => (
              <TextField
                label={it.adminProduct.nameLabel}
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
            name="changes.species"
            render={({ field }) => (
              <Select
                label={it.adminProduct.speciesLabel}
                items={SPECIES_ITEMS}
                selectedKey={field.value ?? null}
                onSelectionChange={(key) => {
                  field.onChange(speciesOf(key));
                }}
              />
            )}
          />
          <Controller
            control={control}
            name="changes.form"
            render={({ field }) => (
              <Select
                label={it.adminProduct.formLabel}
                items={PRODUCT_FORM_ITEMS}
                selectedKey={field.value ?? null}
                onSelectionChange={(key) => {
                  field.onChange(productFormOf(key));
                }}
              />
            )}
          />
          <Controller
            control={control}
            name="changes.lifeStage"
            render={({ field }) => (
              <Select
                label={it.adminProduct.lifeStageLabel}
                items={LIFE_STAGE_ITEMS}
                selectedKey={field.value ?? null}
                onSelectionChange={(key) => {
                  field.onChange(lifeStageOf(key));
                }}
              />
            )}
          />
          <Controller
            control={control}
            name="changes.category"
            render={({ field }) => (
              <Select
                label={it.adminProduct.categoryLabel}
                items={PRODUCT_CATEGORY_ITEMS}
                selectedKey={field.value ?? null}
                onSelectionChange={(key) => {
                  field.onChange(productCategoryOf(key));
                }}
              />
            )}
          />

          {/*
           * Il codice a barre si legge e non si cambia, e la ragione è scritta
           * accanto: il contratto lo tiene fuori da `ProductEdit` apposta.
           */}
          <dl className="nvw-Screen-definitions">
            <dt>{it.adminProduct.barcodeLabel}</dt>
            <dd>{product.barcode ?? it.product.constituents.undeclared}</dd>
          </dl>
          <p className="nvw-Screen-text">{it.adminProduct.barcodeFixed}</p>
        </section>

        <section className="nvw-Screen-section">
          <h2 className="nvw-Screen-sectionTitle">
            {it.adminProduct.recipeTitle}
          </h2>
          {recipe.fields.length === 0 ? (
            <p className="nvw-Screen-text">{it.adminProduct.recipeEmpty}</p>
          ) : null}
          <ul className="nvw-Screen-list">
            {recipe.fields.map((entry, index) => (
              <li key={entry.id}>
                <Controller
                  control={control}
                  name={`changes.recipe.ingredients.${index}.name`}
                  render={({ field, fieldState }) => (
                    <TextField
                      label={`${it.adminProduct.ingredientNameLabel} ${String(index + 1)}`}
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
                  name={`changes.recipe.ingredients.${index}.percentage`}
                  render={({ field, fieldState }) => (
                    <TextField
                      label={`${it.adminProduct.ingredientPercentageLabel} ${String(index + 1)}`}
                      value={
                        typeof field.value === "number"
                          ? String(field.value)
                          : ""
                      }
                      onChange={(value) => {
                        // Vuoto vuol dire «non dichiarata», che nel contratto
                        // è l'assenza del campo, non uno zero.
                        if (value === "") {
                          field.onChange(undefined);
                          return;
                        }
                        const parsed = Number.parseFloat(value);
                        field.onChange(Number.isNaN(parsed) ? value : parsed);
                      }}
                      isInvalid={fieldState.invalid}
                      {...(fieldState.error?.message === undefined
                        ? {}
                        : { errorMessage: fieldState.error.message })}
                    />
                  )}
                />
                <Button
                  variant="ghost"
                  onPress={() => {
                    recipe.remove(index);
                  }}
                >
                  {it.adminProduct.removeIngredient}
                </Button>
              </li>
            ))}
          </ul>
          <Button
            variant="secondary"
            onPress={() => {
              /*
               * La famiglia dell'ingrediente non la sceglie una persona:
               * `ingredientLine` la ricava con `classifyIngredient`, la
               * stessa funzione con cui classifica il backend.
               */
              recipe.append(ingredientLine("", recipe.fields.length + 1));
            }}
          >
            {it.adminProduct.addIngredient}
          </Button>
        </section>

        <Controller
          control={control}
          name="reason"
          render={({ field, fieldState }) => (
            <TextArea
              label={it.adminProduct.reasonLabel}
              placeholder={it.adminProduct.reasonPlaceholder}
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
          <Button
            type="submit"
            variant="primary"
            isPending={isSubmitting}
            isDisabled={!isChanged}
          >
            {it.adminProduct.save}
          </Button>
          <Link className="nvw-Product-link" to={paths.product(productId)}>
            {it.adminReports.openProduct}
          </Link>
        </div>
      </form>

      <RetireSection productId={productId} />
    </>
  );
}

/**
 * Il ritiro, in fondo e staccato dal modulo di correzione: è l'azione che non si
 * torna indietro, e non deve stare a un `Tab` di distanza dal bottone «Salva».
 */
function RetireSection({ productId }: { readonly productId: string }) {
  const {
    control,
    onSubmit,
    isConfirming,
    ask,
    cancel,
    isSubmitting,
    isRetired,
  } = useProductRetireForm(productId);

  if (isRetired) {
    return (
      <Alert
        tone="success"
        title={it.adminProduct.retiredTitle}
        description={it.adminProduct.retiredDescription}
      />
    );
  }

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    void onSubmit(event);
  };

  return (
    <section className="nvw-Screen-section">
      <Button variant="danger" onPress={ask}>
        {it.adminProduct.retire}
      </Button>

      <ConfirmDialog
        heading={it.adminProduct.retireDialogTitle}
        /*
         * Che cosa succede davvero, non «sei sicuro?». La proprietà si chiama
         * `consequence` apposta: il nome del campo è il brief di chi lo riempie.
         */
        consequence={it.adminProduct.retireConsequence}
        isOpen={isConfirming}
        onOpenChange={(next) => {
          if (!next) {
            cancel();
          }
        }}
        confirmLabel={it.adminProduct.retireConfirm}
        cancelLabel={it.app.cancel}
        isPending={isSubmitting}
        onConfirm={() => {
          // Il modulo valida il motivo con lo schema del contratto: senza un
          // motivo valido non parte niente, e l'errore compare sotto il campo.
          void onSubmit();
        }}
      >
        <form className="nvw-Screen-form" onSubmit={submit}>
          <Controller
            control={control}
            name="reason"
            render={({ field, fieldState }) => (
              <TextArea
                label={it.adminProduct.retireReasonLabel}
                placeholder={it.adminProduct.retireReasonPlaceholder}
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
        </form>
      </ConfirmDialog>
    </section>
  );
}
