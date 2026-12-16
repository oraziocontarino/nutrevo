/**
 * Correggere o ritirare un prodotto — the phone's twin of the web screen.
 *
 * Two actions, and neither decides here. **The correction** is
 * `useProductEditForm`: it validates with the contract's schema, sends only the
 * fields that change and recomputes the grade while one types (`scoreRecipe` is
 * pure). **The retirement** is `useProductRetireForm`, which mounts
 * `useProductRetirement`: the confirmation is a gate of the hook, not local
 * state, and `ConfirmDialog` says what really happens.
 */
import { StyleSheet, View } from "react-native";
import { Controller, useFieldArray } from "react-hook-form";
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
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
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
import {
  DefinitionRow,
  Paragraph,
  Screen,
  ScreenHeader,
  Section,
} from "../components/Screen";
import { it, productTitle, scoreAccessibleLabel, translate } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";

export function AdminProductScreen({
  productId,
}: {
  readonly productId: string;
}) {
  const navigation = useAppNavigation();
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
    return (
      <Screen>
        <Skeleton shape="block" lines={6} label={it.adminProduct.loading} />
      </Screen>
    );
  }

  if (product === undefined) {
    return (
      <Screen>
        <EmptyState
          title={it.product.notFoundTitle}
          description={it.product.notFoundDescription}
        />
      </Screen>
    );
  }

  return (
    <Screen>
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

      {/* The grade before and after comes first: it has to arrive before the decision. */}
      <Section title={it.adminProduct.previewTitle}>
        <Paragraph tone="muted">{it.adminProduct.previewDescription}</Paragraph>
        <Card padding="lg">
          {preview === undefined ? (
            <Paragraph>{it.adminProduct.previewMissing}</Paragraph>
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
      </Section>

      <Section title={it.adminProduct.identityTitle}>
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

        {/* The barcode is read and never changed: the contract keeps it out of `ProductEdit`. */}
        <DefinitionRow
          label={it.adminProduct.barcodeLabel}
          value={product.barcode ?? it.product.constituents.undeclared}
        />
        <Paragraph tone="muted">{it.adminProduct.barcodeFixed}</Paragraph>
      </Section>

      <Section title={it.adminProduct.recipeTitle}>
        {recipe.fields.length === 0 ? (
          <Paragraph>{it.adminProduct.recipeEmpty}</Paragraph>
        ) : null}
        {recipe.fields.map((entry, index) => (
          <View key={entry.id} style={styles.ingredient}>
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
                  type="tel"
                  value={
                    typeof field.value === "number" ? String(field.value) : ""
                  }
                  onChange={(value) => {
                    // Empty means «not declared», which in the contract is the
                    // absence of the field, not a zero.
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
          </View>
        ))}
        <Button
          variant="secondary"
          onPress={() => {
            // The family of an ingredient is not chosen by a person:
            // `ingredientLine` derives it with `classifyIngredient`, the same
            // function the backend classifies with.
            recipe.append(ingredientLine("", recipe.fields.length + 1));
          }}
        >
          {it.adminProduct.addIngredient}
        </Button>
      </Section>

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

      <View style={styles.actions}>
        <Button
          variant="primary"
          isPending={isSubmitting}
          isDisabled={!isChanged}
          onPress={() => {
            void onSubmit();
          }}
        >
          {it.adminProduct.save}
        </Button>
        <Button
          variant="ghost"
          onPress={() => {
            navigation.navigate("Product", { productId });
          }}
        >
          {it.adminReports.openProduct}
        </Button>
      </View>

      <RetireSection productId={productId} />
    </Screen>
  );
}

/** The retirement, last and apart: it is the action that cannot be taken back. */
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

  return (
    <Section>
      <Button variant="danger" onPress={ask}>
        {it.adminProduct.retire}
      </Button>

      <ConfirmDialog
        heading={it.adminProduct.retireDialogTitle}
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
          // The form validates the reason with the contract's schema: without a
          // valid one nothing leaves, and the error appears under the field.
          void onSubmit();
        }}
      >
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
      </ConfirmDialog>
    </Section>
  );
}

const styles = StyleSheet.create({
  ingredient: { gap: spacing.sm },
  actions: { gap: spacing.sm },
});
