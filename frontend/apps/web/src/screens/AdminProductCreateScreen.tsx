/**
 * Censire un prodotto a mano — dietro il guardiano del ruolo.
 *
 * Chi lo fa gira i negozi e scrive i prodotti che ha davanti: ogni prodotto censito
 * così è una scansione futura che si risolve subito, senza spendere niente. La
 * schermata non decide nulla — il modulo, la lettura di un indirizzo, il voto in
 * anteprima, il prodotto già a catalogo e la bozza che sopravvive stanno tutti in
 * `useProductCreateForm`, lo stesso hook che monta il telefono.
 *
 * **La scorciatoia è in cima**: si incolla l'indirizzo della pagina del negozio e il
 * modulo si compila. Non si salva da sé: chi censisce rilegge e corregge, e solo
 * «Censisci il prodotto» scrive.
 */
import { Controller, useFieldArray } from "react-hook-form";
import { Link } from "react-router-dom";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Radio,
  RadioGroup,
  ScoreGauge,
  Select,
  TextField,
} from "@nutrevo/design-system/web";
import {
  decimalFromInput,
  decimalToInput,
  ingredientLine,
  lifeStageOf,
  productCategoryOf,
  productFormOf,
  productTargetOf,
  speciesOf,
  useProductCreateForm,
  type SourceMode,
} from "@nutrevo/business-logic";
import {
  LIFE_STAGE_ITEMS,
  PRODUCT_CATEGORY_ITEMS,
  PRODUCT_FORM_ITEMS,
  PRODUCT_TARGET_ITEMS,
  SPECIES_ITEMS,
} from "../i18n/options";
import { it, scoreAccessibleLabel, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { localStorageProductDraft } from "../platform/localStorageProductDraft";
import { BackLink, ScreenHeader } from "../components/ProductCard";
import "./screens.css";
import "./ProductScreen.css";
import { fieldMessage } from "../i18n/fieldMessage";

const copy = it.adminProductCreate;

/** `errorMessage` only when there is one: `exactOptionalPropertyTypes` insists. */
function errorOf(message: string | undefined): { errorMessage?: string } {
  return message === undefined ? {} : { errorMessage: message };
}

function isSourceMode(value: string): value is SourceMode {
  return value === "online" || value === "shop";
}

/** The five numbers a label prints, in the order it prints them. */
const CONSTITUENTS = [
  { name: "protein", label: copy.proteinLabel },
  { name: "fat", label: copy.fatLabel },
  { name: "fibre", label: copy.fibreLabel },
  { name: "ash", label: copy.ashLabel },
  { name: "moisture", label: copy.moistureLabel },
  { name: "energyKcalPer100g", label: copy.energyLabel },
] as const;

export function AdminProductCreateScreen() {
  const form = useProductCreateForm({ storage: localStorageProductDraft });
  const { control } = form;
  const recipe = useFieldArray({ control, name: "recipe.ingredients" });
  const [address, setAddress] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    void form.onSubmit(event);
  };

  const errors = form.formState.errors;
  const ingredientsError =
    fieldMessage(errors.recipe?.ingredients) ??
    fieldMessage(errors.recipe?.ingredients?.root);

  if (form.created !== undefined) {
    return (
      <>
        <BackLink to={paths.admin} label={it.nav.admin} />
        <ScreenHeader title={copy.title} />
        <Alert
          tone="success"
          title={copy.createdTitle}
          description={copy.createdDescription}
        />
        <div className="nvw-Screen-actions">
          <Link
            className="nvw-Product-link"
            to={paths.product(form.created.product.id)}
          >
            {copy.createdOpen}
          </Link>
          <Button
            variant="secondary"
            onPress={() => {
              void form.startAnother();
            }}
          >
            {copy.createdAnother}
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <BackLink to={paths.admin} label={it.nav.admin} />
      <ScreenHeader title={copy.title} description={copy.description} />

      {form.restored ? (
        <>
          <Alert
            tone="info"
            title={copy.restoredTitle}
            description={copy.restoredDescription}
          />
          <div className="nvw-Screen-actions">
            <Button
              variant="ghost"
              onPress={() => {
                void form.discardDraft();
              }}
            >
              {copy.discardDraft}
            </Button>
          </div>
        </>
      ) : null}

      {/* La scorciatoia: un indirizzo, e il modulo si compila. */}
      {form.canReadPages ? (
        <section className="nvw-Screen-section">
          <h2 className="nvw-Screen-sectionTitle">{copy.addressTitle}</h2>
          <p className="nvw-Screen-text">{copy.addressDescription}</p>
          <div className="nvw-Screen-form">
            <TextField
              label={copy.addressLabel}
              type="url"
              placeholder={copy.addressPlaceholder}
              value={address}
              onChange={setAddress}
            />
            <div className="nvw-Screen-actions">
              <Button
                variant="secondary"
                isPending={form.extraction.status === "reading"}
                isDisabled={address.trim() === ""}
                onPress={() => {
                  void form.extractFromAddress(address);
                }}
              >
                {copy.addressRead}
              </Button>
            </div>
            {form.extraction.status === "filled" ? (
              <Alert tone="success" title={copy.addressFilled} />
            ) : null}
            {form.extraction.status === "failed" &&
            form.extraction.failure !== undefined ? (
              <Alert
                tone="warning"
                title={copy.addressFailures[form.extraction.failure]}
              />
            ) : null}
          </div>
        </section>
      ) : form.pageReadingKnown ? (
        <p className="nvw-Screen-text">{copy.addressOff}</p>
      ) : null}

      <form className="nvw-Screen-form" onSubmit={submit}>
        {/* Il voto prima di salvare: è quello che si sta creando. */}
        <section className="nvw-Screen-section">
          <h2 className="nvw-Screen-sectionTitle">{copy.previewTitle}</h2>
          <p className="nvw-Screen-text">{copy.previewDescription}</p>
          <Card padding="lg">
            <div role="group" aria-label={copy.previewTitle}>
              {form.preview === undefined ? (
                <p className="nvw-Screen-text">{copy.previewMissing}</p>
              ) : (
                <ScoreGauge
                  score={form.preview.overallScore}
                  grade={form.preview.grade}
                  bandLabel={translate.band(form.preview.band)}
                  accessibleLabel={scoreAccessibleLabel(
                    form.preview.overallScore,
                    form.preview.grade,
                    form.preview.band,
                  )}
                />
              )}
            </div>
          </Card>
        </section>

        {/* Da dove vengono i dati: obbligatorio. */}
        <section className="nvw-Screen-section">
          <h2 className="nvw-Screen-sectionTitle">{copy.sourceTitle}</h2>
          <p className="nvw-Screen-text">{copy.sourceDescription}</p>
          <RadioGroup
            label={copy.sourceModeLabel}
            value={form.sourceMode}
            onChange={(value) => {
              if (isSourceMode(value)) {
                form.setSourceMode(value);
              }
            }}
          >
            <Radio value="online" label={copy.sourceOnline} />
            <Radio value="shop" label={copy.sourceShop} />
          </RadioGroup>
          {form.sourceMode === "online" ? (
            <Controller
              control={control}
              name="sources.0.url"
              render={({ field, fieldState }) => (
                <TextField
                  label={copy.sourceUrlLabel}
                  type="url"
                  value={field.value}
                  onChange={field.onChange}
                  isRequired
                  isInvalid={fieldState.invalid}
                  {...errorOf(
                    fieldState.invalid ? copy.sourceUrlInvalid : undefined,
                  )}
                />
              )}
            />
          ) : (
            <>
              <TextField
                label={copy.shopNameLabel}
                value={form.shop.name}
                onChange={(name) => {
                  form.setShop({ name, day: form.shop.day });
                }}
                isRequired
              />
              <TextField
                label={copy.shopDayLabel}
                type="date"
                value={form.shop.day}
                onChange={(day) => {
                  form.setShop({ name: form.shop.name, day });
                }}
                isRequired
              />
            </>
          )}
        </section>

        <section className="nvw-Screen-section">
          <h2 className="nvw-Screen-sectionTitle">
            {it.adminProduct.identityTitle}
          </h2>
          <Controller
            control={control}
            name="brand"
            render={({ field, fieldState }) => (
              <TextField
                label={it.adminProduct.brandLabel}
                value={field.value}
                onChange={field.onChange}
                isRequired
                isInvalid={fieldState.invalid}
                {...errorOf(fieldMessage(fieldState.error))}
              />
            )}
          />
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState }) => (
              <TextField
                label={it.adminProduct.nameLabel}
                value={field.value}
                onChange={field.onChange}
                isRequired
                isInvalid={fieldState.invalid}
                {...errorOf(fieldMessage(fieldState.error))}
              />
            )}
          />
          <Controller
            control={control}
            name="barcode"
            render={({ field, fieldState }) => (
              <TextField
                label={it.adminProduct.barcodeLabel}
                description={copy.barcodeHelp}
                value={field.value ?? ""}
                onChange={field.onChange}
                isInvalid={
                  fieldState.invalid || form.barcodeCheck === "bad_check_digit"
                }
                // Told while it is typed, in our words and not the contract's.
                {...errorOf(
                  form.barcodeCheck === "bad_check_digit"
                    ? copy.barcodeBadDigit
                    : fieldMessage(fieldState.error),
                )}
              />
            )}
          />
          <Controller
            control={control}
            name="species"
            render={({ field }) => (
              <Select
                label={it.adminProduct.speciesLabel}
                items={SPECIES_ITEMS}
                selectedKey={field.value}
                onSelectionChange={(key) => {
                  field.onChange(speciesOf(key));
                }}
              />
            )}
          />
          <Controller
            control={control}
            name="form"
            render={({ field }) => (
              <Select
                label={it.adminProduct.formLabel}
                items={PRODUCT_FORM_ITEMS}
                selectedKey={field.value}
                onSelectionChange={(key) => {
                  field.onChange(productFormOf(key));
                }}
              />
            )}
          />
          <Controller
            control={control}
            name="lifeStage"
            render={({ field }) => (
              <Select
                label={it.adminProduct.lifeStageLabel}
                items={LIFE_STAGE_ITEMS}
                selectedKey={field.value}
                onSelectionChange={(key) => {
                  field.onChange(lifeStageOf(key));
                }}
              />
            )}
          />
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <Select
                label={it.adminProduct.categoryLabel}
                items={PRODUCT_CATEGORY_ITEMS}
                selectedKey={field.value}
                onSelectionChange={(key) => {
                  field.onChange(productCategoryOf(key));
                }}
              />
            )}
          />
        </section>

        <section className="nvw-Screen-section">
          <h2 className="nvw-Screen-sectionTitle">{copy.targetsTitle}</h2>
          <p className="nvw-Screen-text">{copy.targetsDescription}</p>
          <Controller
            control={control}
            name="targets"
            render={({ field }) => (
              <>
                {PRODUCT_TARGET_ITEMS.map((item) => (
                  <Checkbox
                    key={item.id}
                    label={item.label}
                    isSelected={field.value.some(
                      (target) => target === item.id,
                    )}
                    onChange={(selected) => {
                      const target = productTargetOf(item.id);
                      if (target === undefined) {
                        return;
                      }
                      field.onChange(
                        selected
                          ? [...field.value, target]
                          : field.value.filter((held) => held !== target),
                      );
                    }}
                  />
                ))}
              </>
            )}
          />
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
                  name={`recipe.ingredients.${index}.name`}
                  render={({ field, fieldState }) => (
                    <TextField
                      label={`${it.adminProduct.ingredientNameLabel} ${String(index + 1)}`}
                      value={field.value}
                      onChange={field.onChange}
                      isInvalid={fieldState.invalid}
                      {...errorOf(fieldMessage(fieldState.error))}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name={`recipe.ingredients.${index}.percentage`}
                  render={({ field, fieldState }) => (
                    <TextField
                      label={`${it.adminProduct.ingredientPercentageLabel} ${String(index + 1)}`}
                      value={decimalToInput(field.value)}
                      onChange={(text) => {
                        field.onChange(decimalFromInput(text));
                      }}
                      isInvalid={fieldState.invalid}
                      {...errorOf(fieldMessage(fieldState.error))}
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
          {ingredientsError === undefined ? null : (
            <p className="nvw-Screen-text" role="alert">
              {ingredientsError}
            </p>
          )}
          <Button
            variant="secondary"
            onPress={() => {
              /* La famiglia la ricava `ingredientLine`, non la sceglie nessuno. */
              recipe.append(ingredientLine("", recipe.fields.length + 1));
            }}
          >
            {it.adminProduct.addIngredient}
          </Button>
        </section>

        <section className="nvw-Screen-section">
          <h2 className="nvw-Screen-sectionTitle">
            {it.adminProduct.constituentsTitle}
          </h2>
          <p className="nvw-Screen-text">{copy.constituentsDescription}</p>
          {CONSTITUENTS.map((constituent) => (
            <Controller
              key={constituent.name}
              control={control}
              name={`analyticalConstituents.${constituent.name}`}
              render={({ field, fieldState }) => (
                <TextField
                  label={constituent.label}
                  value={decimalToInput(field.value)}
                  onChange={(text) => {
                    field.onChange(decimalFromInput(text));
                  }}
                  isInvalid={fieldState.invalid}
                  {...errorOf(fieldMessage(fieldState.error))}
                />
              )}
            />
          ))}
        </section>

        {form.refusedByGate ? (
          <Alert
            tone="error"
            title={copy.gateTitle}
            description={copy.gateDescription}
          />
        ) : null}

        {form.duplicate === undefined ? null : (
          <div role="alert">
            <Alert
              tone="warning"
              title={copy.duplicateTitle}
              description={`${form.duplicate.brand} · ${form.duplicate.name}. ${
                form.duplicate.matchedBy === "barcode"
                  ? copy.duplicateByBarcode
                  : copy.duplicateByName
              } ${copy.duplicateKept}`}
            />
            <Link
              className="nvw-Product-link"
              to={paths.adminProduct(form.duplicate.id)}
            >
              {copy.duplicateOpen}
            </Link>
          </div>
        )}

        <div className="nvw-Screen-actions">
          <Button type="submit" variant="primary" isPending={form.isSubmitting}>
            {copy.save}
          </Button>
        </div>
      </form>
    </>
  );
}
