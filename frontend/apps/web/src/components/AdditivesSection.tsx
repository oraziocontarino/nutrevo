/**
 * The additives found in the recipe, each with the card the reader can open.
 *
 * `AdditiveCard` takes primitives, so the card in the dialog is written here out
 * of the same strings: code, name, category, risk and the text of
 * `descriptionKey`, which the contract carries as a key and `it.ts` turns into a
 * sentence.
 */
import { useState } from "react";
import { AdditiveCard, Dialog } from "@nutrevo/design-system/web";
import type { Additive } from "@nutrevo/contracts";
import { formatDateTime, it, translate } from "../i18n/it";
import "../screens/screens.css";

export function AdditivesSection({
  additives,
}: {
  readonly additives: readonly Additive[];
}) {
  const [open, setOpen] = useState<Additive | null>(null);

  return (
    <section className="nvw-Screen-section">
      <h2 className="nvw-Screen-sectionTitle">{it.product.additivesTitle}</h2>
      {additives.length === 0 ? (
        <p className="nvw-Screen-text">{it.product.additivesEmpty}</p>
      ) : (
        <ul className="nvw-Screen-list">
          {additives.map((additive) => (
            <li key={additive.code}>
              <AdditiveCard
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
            </li>
          ))}
        </ul>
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
          <>
            <dl className="nvw-Screen-definitions">
              <dt>{it.product.additiveCodeLabel}</dt>
              <dd>{open.code}</dd>
              <dt>{it.product.additiveCategoryLabel}</dt>
              <dd>{translate.additiveCategory(open.category)}</dd>
              <dt>{it.product.additiveRiskLabel}</dt>
              <dd>{translate.additiveRisk(open.risk)}</dd>
            </dl>
            <p className="nvw-Screen-text">
              {translate.additiveDescription(open.descriptionKey, open.risk)}
            </p>
            {open.sources === undefined || open.sources.length === 0 ? null : (
              <>
                <h3 className="nvw-Screen-sectionTitle">
                  {it.product.additiveSourcesTitle}
                </h3>
                <ul className="nvw-Screen-list">
                  {open.sources.map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        {source.title ?? source.url}
                      </a>{" "}
                      <span>{formatDateTime(source.retrievedAt)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </Dialog>
    </section>
  );
}
