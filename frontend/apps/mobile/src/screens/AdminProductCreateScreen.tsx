/**
 * Censire un prodotto a mano — the phone's twin of the web screen.
 *
 * **This is the screen that will be used standing up in a shop, with a phone in one
 * hand.** What that asks for, and how it is answered:
 *
 *  - **Nothing typed is lost.** The draft is put away as it changes and taken back on
 *    the next opening (`useProductCreateForm` with `secureStoreProductDraft`), so a
 *    telephone call, or an operating system that closes the application behind it,
 *    costs nothing. There is no «save draft» button to forget to press.
 *  - **One thing at a time, in the order a label is read**: the shortcut, where the
 *    data comes from, the identity, the ingredients, the panel. Each is its own
 *    section with a title, and the grade stays in view at the top, so a correction is
 *    seen to move it without scrolling to find out.
 *  - **Big fields**, the ones of the design system, which already keep the touch
 *    target; a number field is text because an Italian label prints a comma.
 *
 * Neither this file nor its web twin decides anything: the form, the reading of an
 * address, the grade, the product already there and the draft are all
 * `useProductCreateForm`.
 */
import { StyleSheet, View } from "react-native";
import { Controller, useFieldArray } from "react-hook-form";
import { useState } from "react";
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
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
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
import { secureStoreProductDraft } from "../platform/secureStoreProductDraft";
import { Paragraph, Screen, ScreenHeader, Section } from "../components/Screen";
import { useAppNavigation } from "../shell/routes";
import { fieldMessage } from "../i18n/fieldMessage";

const copy = it.adminProductCreate;

/** `errorMessage` only when there is one: `exactOptionalPropertyTypes` insists. */
function errorOf(message: string | undefined): { errorMessage?: string } {
  return message === undefined ? {} : { errorMessage: message };
}

function isSourceMode(value: string): value is SourceMode {
  return value === "online" || value === "shop";
}

/** The numbers a label prints, in the order it prints them. */
const CONSTITUENTS = [
  { name: "protein", label: copy.proteinLabel },
  { name: "fat", label: copy.fatLabel },
  { name: "fibre", label: copy.fibreLabel },
  { name: "ash", label: copy.ashLabel },
  { name: "moisture", label: copy.moistureLabel },
  { name: "energyKcalPer100g", label: copy.energyLabel },
] as const;

export function AdminProductCreateScreen() {
  const navigation = useAppNavigation();
  const form = useProductCreateForm({ storage: secureStoreProductDraft });
  const { control } = form;
  const recipe = useFieldArray({ control, name: "recipe.ingredients" });
  const [address, setAddress] = useState("");

  const errors = form.formState.errors;
  const ingredientsError =
    fieldMessage(errors.recipe?.ingredients) ??
    fieldMessage(errors.recipe?.ingredients?.root);

  if (form.created !== undefined) {
    const productId = form.created.product.id;
    return (
      <Screen>
        <ScreenHeader title={copy.title} />
        <Alert
          tone="success"
          title={copy.createdTitle}
          description={copy.createdDescription}
        />
        <View style={styles.actions}>
          <Button
            variant="primary"
            onPress={() => {
              navigation.navigate("Product", { productId });
            }}
          >
            {copy.createdOpen}
          </Button>
          <Button
            variant="secondary"
            onPress={() => {
              void form.startAnother();
            }}
          >
            {copy.createdAnother}
          </Button>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={copy.title} description={copy.description} />

      {form.restored ? (
        <View style={styles.actions}>
          <Alert
            tone="info"
            title={copy.restoredTitle}
            description={copy.restoredDescription}
          />
          <Button
            variant="ghost"
            onPress={() => {
              void form.discardDraft();
            }}
          >
            {copy.discardDraft}
          </Button>
        </View>
      ) : null}

      {/* The grade first, and always in view: it is what is being created. */}
      <Section title={copy.previewTitle}>
        <Card padding="lg">
          {form.preview === undefined ? (
            <Paragraph tone="muted">{copy.previewMissing}</Paragraph>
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
        </Card>
      </Section>

      {/* The shortcut: an address, and the form fills itself. */}
      {form.canReadPages ? (
        <Section title={copy.addressTitle}>
          <Paragraph tone="muted">{copy.addressDescription}</Paragraph>
          <TextField
            label={copy.addressLabel}
            type="url"
            placeholder={copy.addressPlaceholder}
            value={address}
            onChange={setAddress}
          />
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
        </Section>
      ) : form.pageReadingKnown ? (
        <Paragraph tone="muted">{copy.addressOff}</Paragraph>
      ) : null}

      <Section title={copy.sourceTitle}>
        <Paragraph tone="muted">{copy.sourceDescription}</Paragraph>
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
      </Section>

      <Section title={it.adminProduct.identityTitle}>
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
              type="tel"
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
      </Section>

      <Section title={copy.targetsTitle}>
        <Paragraph tone="muted">{copy.targetsDescription}</Paragraph>
        <Controller
          control={control}
          name="targets"
          render={({ field }) => (
            <>
              {PRODUCT_TARGET_ITEMS.map((item) => (
                <Checkbox
                  key={item.id}
                  label={item.label}
                  isSelected={field.value.some((target) => target === item.id)}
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
      </Section>

      <Section title={it.adminProduct.recipeTitle}>
        {recipe.fields.length === 0 ? (
          <Paragraph>{it.adminProduct.recipeEmpty}</Paragraph>
        ) : null}
        {recipe.fields.map((entry, index) => (
          <View key={entry.id} style={styles.ingredient}>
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
          </View>
        ))}
        {ingredientsError === undefined ? null : (
          <Paragraph>{ingredientsError}</Paragraph>
        )}
        <Button
          variant="secondary"
          onPress={() => {
            // The family is `ingredientLine`'s, derived with `classifyIngredient`.
            recipe.append(ingredientLine("", recipe.fields.length + 1));
          }}
        >
          {it.adminProduct.addIngredient}
        </Button>
      </Section>

      <Section title={it.adminProduct.constituentsTitle}>
        <Paragraph tone="muted">{copy.constituentsDescription}</Paragraph>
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
      </Section>

      {form.refusedByGate ? (
        <Alert
          tone="error"
          title={copy.gateTitle}
          description={copy.gateDescription}
        />
      ) : null}

      {form.duplicate === undefined ? null : (
        <View style={styles.actions}>
          <Alert
            tone="warning"
            title={copy.duplicateTitle}
            description={`${form.duplicate.brand} · ${form.duplicate.name}. ${
              form.duplicate.matchedBy === "barcode"
                ? copy.duplicateByBarcode
                : copy.duplicateByName
            } ${copy.duplicateKept}`}
          />
          <Button
            variant="secondary"
            onPress={() => {
              if (form.duplicate !== undefined) {
                navigation.navigate("AdminProduct", {
                  productId: form.duplicate.id,
                });
              }
            }}
          >
            {copy.duplicateOpen}
          </Button>
        </View>
      )}

      <View style={styles.actions}>
        <Button
          variant="primary"
          isPending={form.isSubmitting}
          onPress={() => {
            void form.onSubmit();
          }}
        >
          {copy.save}
        </Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ingredient: { gap: spacing.sm },
  actions: { gap: spacing.sm },
});
