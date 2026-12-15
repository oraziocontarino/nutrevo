/**
 * The additives found in the recipe, each with the sheet the reader can open.
 *
 * `AdditiveCard` takes primitives, so the card inside the dialog is written here
 * out of the same strings: code, name, category, risk and the text of
 * `descriptionKey`, which the contract carries as a key and `it.ts` turns into a
 * sentence.
 *
 * Platform note: the web opens a modal dialog, mobile the design system's
 * `Dialog`, which is a sheet. Same props, same words.
 */
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { AdditiveCard, Button, Dialog } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import type { Additive } from "@nutrevo/contracts";
import { formatDateTime, it, translate } from "../i18n/it";
import { DefinitionRow, Paragraph, Section } from "./Screen";

export function AdditivesSection({
  additives,
}: {
  readonly additives: readonly Additive[];
}) {
  const [open, setOpen] = useState<Additive | null>(null);

  return (
    <Section title={it.product.additivesTitle}>
      {additives.length === 0 ? (
        <Paragraph tone="muted">{it.product.additivesEmpty}</Paragraph>
      ) : (
        <View
          accessibilityRole="list"
          accessibilityLabel={it.product.additivesTitle}
          style={styles.list}
        >
          {additives.map((additive) => (
            <AdditiveCard
              key={additive.code}
              code={additive.code}
              name={additive.name}
              categoryLabel={translate.additiveCategory(additive.category)}
              risk={additive.risk}
              riskLabel={translate.additiveRisk(additive.risk)}
              description={translate.additiveDescription(
                additive.descriptionKey,
                additive.risk,
              )}
              openLabel={`${it.product.additiveOpen}: ${additive.name}`}
              onOpen={() => {
                setOpen(additive);
              }}
            />
          ))}
        </View>
      )}

      <Dialog
        heading={open === null ? it.product.additivesTitle : open.name}
        isOpen={open !== null}
        isDismissable
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setOpen(null);
          }
        }}
      >
        {open === null ? null : (
          <View style={styles.sheet}>
            <DefinitionRow
              label={it.product.additiveCodeLabel}
              value={open.code}
            />
            <DefinitionRow
              label={it.product.additiveCategoryLabel}
              value={translate.additiveCategory(open.category)}
            />
            <DefinitionRow
              label={it.product.additiveRiskLabel}
              value={translate.additiveRisk(open.risk)}
            />
            <Paragraph>
              {translate.additiveDescription(open.descriptionKey, open.risk)}
            </Paragraph>
            {open.sources === undefined || open.sources.length === 0 ? null : (
              <Section title={it.product.additiveSourcesTitle}>
                {open.sources.map((source) => (
                  <Button
                    key={source.url}
                    variant="ghost"
                    size="sm"
                    onPress={() => {
                      void Linking.openURL(source.url);
                    }}
                  >
                    {`${source.title ?? source.url} · ${formatDateTime(source.retrievedAt)}`}
                  </Button>
                ))}
              </Section>
            )}
          </View>
        )}
      </Dialog>
    </Section>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  sheet: { gap: spacing.sm },
});
