/**
 * The additives, as Mongo keeps them.
 *
 * An additive is an entity, not a string inside an evaluation: `code` is its identity
 * and the key of the card the user opens on it, which is why the collection carries a
 * unique index on it. The public identifier of an additive **is** its `code`, so this
 * repository has no `_id` to translate: the document is keyed on `code`.
 */
import type { Collection, Db } from "mongodb";
import { AdditiveSchema, type Additive } from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import { parseStored } from "./documentId.js";

/** An additive as the collection stores it. */
type AdditiveDocument = Additive;

/** The document as the contract wants it. */
function toAdditive(document: AdditiveDocument): Additive {
  return parseStored(AdditiveSchema, {
    code: document.code,
    name: document.name,
    category: document.category,
    risk: document.risk,
    descriptionKey: document.descriptionKey,
    ...(document.sources === undefined ? {} : { sources: document.sources }),
  });
}

/** Everything the service does with the additives. */
export interface AdditiveRepository {
  byCode(code: string): Promise<Additive | null>;
  /** The cards of a list of codes, in the order of the catalogue. */
  byCodes(codes: readonly string[]): Promise<Additive[]>;
  /** Writes the card, or updates the one that already has that code. */
  upsert(additive: Additive): Promise<Additive>;
  count(): Promise<number>;
}

/** The repository of `nv_additives`. */
export function createAdditiveRepository(db: Db): AdditiveRepository {
  const collection: Collection<AdditiveDocument> = db.collection(
    COLLECTIONS.additives,
  );

  return {
    async byCode(code) {
      const document = await collection.findOne({ code });
      return document === null ? null : toAdditive(document);
    },

    async byCodes(codes) {
      if (codes.length === 0) {
        return [];
      }

      const documents = await collection
        .find({ code: { $in: [...codes] } })
        .sort({ code: 1 })
        .toArray();

      return documents.map(toAdditive);
    },

    async upsert(additive) {
      await collection.updateOne(
        { code: additive.code },
        { $set: additive },
        { upsert: true },
      );

      return toAdditive(additive);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
