/**
 * The catalogue, as Mongo keeps it.
 *
 * The only place that knows what a product document looks like. `_id` is turned into
 * `id` here and nowhere else, and every method answers a type of `@nutrevo/contracts`.
 */
import type { Collection, Db, Filter, Sort } from "mongodb";
import { z } from "zod";
import {
  ProductCategorySchema,
  ProductSchema,
  SpeciesSchema,
  type LifeStage,
  type ListProductsQuery,
  type PaginationMeta,
  type Product,
  type ProductCategory,
  type ProductEdit,
  type ProductForm,
  type ProductTarget,
  type Recipe,
  type Species,
} from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import { COLLECTIONS } from "./collections.js";
import {
  idOf,
  newObjectId,
  parseStored,
  toIsoDateTime,
  toObjectId,
} from "./documentId.js";

/**
 * A product as the collection stores it: the contract, with dates as dates — and
 * with the fields that the contract gained **after** some documents were written
 * declared optional.
 *
 * This is not the same shape as `Product`, and treating the two as one is what broke
 * the catalogue: `targets` became required in the contract, every document already in
 * `nv_products` had been written without it, and the parse of every read failed. The
 * document is what *was* written; the contract is what the client is *promised*. The
 * second may grow; the first cannot be rewritten backwards.
 *
 * **The rule, for the next required field.** A field added to the contract is
 * optional here and gets its meaning-preserving default in `toProduct` below. It is
 * not made optional in the contract (the client has the right to always receive it)
 * and the stored documents are not silently trusted either: the default has to say
 * something true about a document written before the field existed.
 */
type ProductDocument = Omit<
  Product,
  "id" | "createdAt" | "updatedAt" | "targets"
> & {
  _id: ReturnType<typeof newObjectId>;
  createdAt: Date;
  updatedAt: Date;
  /**
   * Absent in every product registered before the label claims existed as a concept.
   * Absence is not «unknown»: that product simply has no declaration recorded, which
   * is exactly what the empty array of the contract means.
   */
  targets?: ProductTarget[];
  /**
   * When an administrator withdrew it. Absent on every product that is in force.
   *
   * **It is not in `ProductSchema`, and it never will be.** A withdrawn product does
   * not leave this backend at all: it is filtered out of the catalogue, the search,
   * the sheet, the rankings and the alternatives, so no client ever receives one and
   * no client needs a field to tell the two apart. Putting it in the contract would
   * hand every reader a state they can only get wrong.
   */
  retiredAt?: Date;
  /** The administrator who withdrew it. */
  retiredBy?: string;
  /** What they wrote when they did. */
  retireReason?: string;
};

/**
 * The condition every public read carries: **in force, not withdrawn.**
 *
 * Written once and merged into each filter rather than repeated, because a read that
 * forgets it is a read that serves a product somebody deliberately took down — and
 * forgetting it is silent.
 */
function live(extra: Filter<ProductDocument> = {}): Filter<ProductDocument> {
  return { ...extra, retiredAt: { $exists: false } };
}

/** A string, as a pattern that matches only itself. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** What an administrator writes when they withdraw a product. */
export interface Retirement {
  readonly actorId: string;
  readonly reason: string;
}

/** What a caller hands over to register a product. */
export type NewProduct = Omit<Product, "id" | "createdAt" | "updatedAt">;

/** A page of products and what the caller needs to walk the collection. */
export interface ProductPage {
  readonly items: Product[];
  readonly meta: PaginationMeta;
}

/**
 * The document as the contract wants it.
 *
 * `_id` is not carried over: `ProductSchema` is a plain Zod object, so `parseStored`
 * strips every key the contract does not declare. That is the border, and the tests
 * assert that nothing named `_id` ever reaches a body.
 */
function toProduct(document: ProductDocument): Product {
  return parseStored(ProductSchema, {
    ...document,
    id: idOf(document),
    // The one translation that is not a rename: a document written before `targets`
    // existed declares nothing, and «nothing declared» is `[]`, not `undefined`.
    // Here, not in the schema: the contract keeps promising the field to the client.
    targets: document.targets ?? [],
    createdAt: toIsoDateTime(document.createdAt),
    updatedAt: toIsoDateTime(document.updatedAt),
  });
}

/**
 * The filter a list query turns into.
 *
 * Every filter is a condition of the **Mongo query**, never a `filter()` on what came
 * back: `list` pages with `skip` and `limit` and counts with the same filter, so a
 * condition applied afterwards would hand out pages of the wrong size and a `total`
 * that does not match them. It is the kind of defect that only shows up once the
 * catalogue is bigger than one page.
 */
function filterOf(query: {
  search?: string | undefined;
  species?: Species | undefined;
  form?: ProductForm | undefined;
  lifeStage?: LifeStage | undefined;
  category?: ProductCategory | undefined;
  targets?: readonly ProductTarget[] | undefined;
}): Filter<ProductDocument> {
  const filter: Filter<ProductDocument> = {};

  if (query.species !== undefined) {
    filter.species = query.species;
  }

  if (query.form !== undefined) {
    filter.form = query.form;
  }

  if (query.lifeStage !== undefined) {
    filter.lifeStage = query.lifeStage;
  }

  if (query.category !== undefined) {
    filter.category = query.category;
  }

  // `$all`, so several targets are an **AND**: «for a neutered cat *and* indoor»
  // keeps a product whose label claims both, not either. `$in` would answer a
  // different question, and a wider one.
  if (query.targets !== undefined && query.targets.length > 0) {
    filter.targets = { $all: [...query.targets] };
  }

  if (query.search !== undefined && query.search.trim() !== "") {
    filter.$text = { $search: query.search.trim() };
  }

  return filter;
}

/** How many products of a kind the catalogue holds. */
export interface CategoryCount {
  readonly category: ProductCategory;
  readonly species: Species;
  readonly count: number;
}

/** The shape one row of the grouping comes back as, checked before it is read. */
const CategoryCountSchema = z.object({
  category: ProductCategorySchema,
  species: SpeciesSchema,
  count: z.number().int().min(0),
});

/**
 * Everything the service does with the catalogue.
 *
 * **Every read here answers only products in force.** A withdrawn one is invisible
 * to `byId`, `byBarcode`, `byIds`, `idsInCategory`, `countByCategory` and `list`
 * alike, which is what takes it out of the sheet, the search, the catalogue, the
 * rankings and the alternatives in one move. `retiredByBarcode` is the single
 * deliberate exception, and it exists for the one caller that has to know.
 */
export interface ProductRepository {
  byId(id: string): Promise<Product | null>;
  byBarcode(barcode: string): Promise<Product | null>;
  /**
   * Whether this barcode belongs to a product an administrator withdrew.
   *
   * **This is the one place the catalogue admits a withdrawn product exists**, and
   * it closes the trap that makes a withdrawal undo itself: without it the chain
   * does not find the product at step 2, walks down to Open Pet Food Facts at step
   * 3, and registers the very product that was just taken down. A decision the
   * chain ignores is not a decision.
   */
  retiredByBarcode(barcode: string): Promise<boolean>;
  /**
   * The product in force with this brand and this name, spelled the same way up to
   * case and surrounding spaces.
   *
   * What cataloguing by hand asks when there is no barcode to ask about: the same
   * identity `upsertByIdentity` uses for a product without one, only less literal,
   * because a person types «buona crocchetta» where a source printed «Buona Crocchetta».
   */
  byBrandAndName(brand: string, name: string): Promise<Product | null>;
  /** The products with these identifiers, keyed by identifier. */
  byIds(ids: readonly string[]): Promise<Map<string, Product>>;
  /**
   * The identifiers of the products of one category, and of one species when asked.
   * It is what the alternatives and the rankings narrow on before they sort.
   */
  idsInCategory(filter: {
    category: ProductCategory;
    species?: Species | undefined;
    excludeId?: string | undefined;
  }): Promise<string[]>;
  /** How many of these products there are, per category and species. */
  countByCategory(ids: readonly string[]): Promise<CategoryCount[]>;
  list(query: ListProductsQuery): Promise<ProductPage>;
  insert(product: NewProduct, now?: Date): Promise<Product>;
  /**
   * Writes the product, matching on its barcode when it has one and on brand plus
   * name when it has not. Answers the stored product; running it twice stores one.
   *
   * **`null` means that identity belongs to a product an administrator withdrew,
   * and nothing was written.** The second guard of the withdrawal, after the one in
   * the chain: whoever adds a seventh step to the chain in six months inherits it
   * without having to remember it.
   */
  upsertByIdentity(product: NewProduct, now?: Date): Promise<Product | null>;
  /**
   * Corrects the composition of a product, which is what an approved `recipe` edit
   * means. The product is updated, never replaced: its identifier, and so every link
   * to it, stays.
   */
  updateRecipe(id: string, recipe: Recipe, now?: Date): Promise<Product | null>;
  /**
   * Applies an administrator's correction. Same promise as `updateRecipe`: the
   * document is updated in place, so every link to it survives.
   */
  applyEdit(id: string, edit: ProductEdit, now?: Date): Promise<Product | null>;
  /**
   * Withdraws a product: out of every public answer, still in the collection.
   *
   * **Never a `deleteOne`.** History, favourites and evaluations all point at this
   * document, and one that disappears leaves them broken. Answers the product as it
   * was at the moment it was taken down, or `null` when there was nothing in force
   * to take down.
   */
  retire(
    id: string,
    retirement: Retirement,
    now?: Date,
  ): Promise<Product | null>;
  count(): Promise<number>;
}

/** The repository of `nv_products`. */
export function createProductRepository(db: Db): ProductRepository {
  const collection: Collection<ProductDocument> = db.collection(
    COLLECTIONS.products,
  );

  async function byFilter(
    filter: Filter<ProductDocument>,
  ): Promise<Product | null> {
    const document = await collection.findOne(filter);
    return document === null ? null : toProduct(document);
  }

  function identityFilter(product: NewProduct): Filter<ProductDocument> {
    return product.barcode === undefined
      ? { brand: product.brand, name: product.name }
      : { barcode: product.barcode };
  }

  return {
    async byId(id) {
      const objectId = toObjectId(id);
      return objectId === null ? null : byFilter(live({ _id: objectId }));
    },

    async byBarcode(barcode) {
      return byFilter(live({ barcode }));
    },

    async byBrandAndName(brand, name) {
      return byFilter(
        live({
          brand: new RegExp(`^${escapeRegExp(brand.trim())}$`, "i"),
          name: new RegExp(`^${escapeRegExp(name.trim())}$`, "i"),
        }),
      );
    },

    async retiredByBarcode(barcode) {
      const document = await collection.findOne(
        { barcode, retiredAt: { $exists: true } },
        { projection: { _id: 1 } },
      );

      return document !== null;
    },

    async byIds(ids) {
      const objectIds = ids
        .map(toObjectId)
        .filter((objectId) => objectId !== null);

      if (objectIds.length === 0) {
        return new Map();
      }

      const documents = await collection
        .find(live({ _id: { $in: objectIds } }))
        .toArray();

      return new Map(
        documents.map((document) => {
          const product = toProduct(document);
          return [product.id, product];
        }),
      );
    },

    async idsInCategory(query) {
      const filter: Filter<ProductDocument> = live({
        category: query.category,
      });
      if (query.species !== undefined) {
        filter.species = query.species;
      }

      const excluded =
        query.excludeId === undefined ? null : toObjectId(query.excludeId);
      if (excluded !== null) {
        filter._id = { $ne: excluded };
      }

      const documents = await collection
        .find(filter, { projection: { _id: 1 } })
        .toArray();

      return documents.map(idOf);
    },

    async countByCategory(ids) {
      const objectIds = ids
        .map(toObjectId)
        .filter((objectId) => objectId !== null);

      if (objectIds.length === 0) {
        return [];
      }

      const rows = await collection
        .aggregate([
          { $match: live({ _id: { $in: objectIds } }) },
          {
            $group: {
              _id: { category: "$category", species: "$species" },
              count: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              category: "$_id.category",
              species: "$_id.species",
              count: 1,
            },
          },
          { $sort: { category: 1, species: 1 } },
        ])
        .toArray();

      // The driver types an aggregation row as a bare document, so the shape is
      // checked rather than asserted: the parse **is** the type guard.
      return rows.map((row) => CategoryCountSchema.parse(row));
    },

    async list(query) {
      const filter = live(filterOf(query));
      const skip = (query.page - 1) * query.pageSize;

      // Free text is ordered by how well it matched; everything else alphabetically,
      // which at least is stable from one page to the next.
      const sort: Sort =
        filter.$text === undefined
          ? { brand: 1, name: 1, _id: 1 }
          : { score: { $meta: "textScore" }, _id: 1 };

      const [documents, total] = await Promise.all([
        collection
          .find(filter)
          .sort(sort)
          .skip(skip)
          .limit(query.pageSize)
          .toArray(),
        collection.countDocuments(filter),
      ]);

      return {
        items: documents.map(toProduct),
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.ceil(total / query.pageSize),
        },
      };
    },

    async insert(product, now = new Date()) {
      const document: ProductDocument = {
        ...product,
        _id: newObjectId(),
        createdAt: now,
        updatedAt: now,
      };

      await collection.insertOne(document);
      return toProduct(document);
    },

    async upsertByIdentity(product, now = new Date()) {
      const filter = identityFilter(product);

      // The identity is checked against **every** document, withdrawn ones
      // included, and not with `live()`: a withdrawn product still owns its
      // barcode, and an upsert that could not see it would insert a second
      // document with the same number and hit the unique index. Found withdrawn,
      // nothing is written — the chain is told «nothing found», which is exactly
      // what a withdrawal means to it.
      const existing = await collection.findOne(filter, {
        projection: { _id: 1, retiredAt: 1 },
      });
      if (existing?.retiredAt !== undefined) {
        return null;
      }

      const updated = await collection.findOneAndUpdate(
        live(filter),
        {
          $set: { ...product, updatedAt: now },
          $setOnInsert: { _id: newObjectId(), createdAt: now },
        },
        { upsert: true, returnDocument: "after" },
      );

      if (updated === null) {
        // `returnDocument: "after"` with `upsert` always answers a document; this is
        // here so the contract of the method holds without a non-null assertion.
        const stored = await collection.findOne(live(filter));
        if (stored === null) {
          throw new AppError("internal_error");
        }
        return toProduct(stored);
      }

      return toProduct(updated);
    },

    async updateRecipe(id, recipe, now = new Date()) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      const updated = await collection.findOneAndUpdate(
        live({ _id: objectId }),
        { $set: { recipe, updatedAt: now } },
        { returnDocument: "after" },
      );

      return updated === null ? null : toProduct(updated);
    },

    async applyEdit(id, edit, now = new Date()) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      // Written out key by key rather than spread. `exactOptionalPropertyTypes`
      // is the reason and it is a good one: a spread of the parsed body carries
      // `brand?: string | undefined`, and `$set: { brand: undefined }` is not «do
      // not touch brand», it is a write the driver refuses to type. A key the
      // edit does not carry contributes nothing at all, which is what makes this
      // a correction and not a replacement.
      const patch = {
        ...(edit.brand === undefined ? {} : { brand: edit.brand }),
        ...(edit.name === undefined ? {} : { name: edit.name }),
        ...(edit.species === undefined ? {} : { species: edit.species }),
        ...(edit.form === undefined ? {} : { form: edit.form }),
        ...(edit.lifeStage === undefined ? {} : { lifeStage: edit.lifeStage }),
        ...(edit.category === undefined ? {} : { category: edit.category }),
        ...(edit.targets === undefined ? {} : { targets: edit.targets }),
        ...(edit.imageUrl === undefined ? {} : { imageUrl: edit.imageUrl }),
        ...(edit.recipe === undefined ? {} : { recipe: edit.recipe }),
        ...(edit.analyticalConstituents === undefined
          ? {}
          : { analyticalConstituents: edit.analyticalConstituents }),
        updatedAt: now,
      };

      const updated = await collection.findOneAndUpdate(
        live({ _id: objectId }),
        { $set: patch },
        { returnDocument: "after" },
      );

      return updated === null ? null : toProduct(updated);
    },

    async retire(id, retirement, now = new Date()) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      // `live` in the filter makes it idempotent in the only way that matters: a
      // second withdrawal matches nothing and answers `null`, so the first
      // administrator's reason and instant are never overwritten by the second.
      const updated = await collection.findOneAndUpdate(
        live({ _id: objectId }),
        {
          $set: {
            retiredAt: now,
            retiredBy: retirement.actorId,
            retireReason: retirement.reason,
            updatedAt: now,
          },
        },
        { returnDocument: "after" },
      );

      if (updated === null) {
        return null;
      }

      // Parsed through the contract like every other read: the three fields of the
      // withdrawal are not in `ProductSchema`, so they are stripped here and the
      // caller gets the product as it was in force.
      return toProduct(updated);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
