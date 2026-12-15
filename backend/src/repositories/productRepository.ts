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
};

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

/** Everything the service does with the catalogue. */
export interface ProductRepository {
  byId(id: string): Promise<Product | null>;
  byBarcode(barcode: string): Promise<Product | null>;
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
   */
  upsertByIdentity(product: NewProduct, now?: Date): Promise<Product>;
  /**
   * Corrects the composition of a product, which is what an approved `recipe` edit
   * means. The product is updated, never replaced: its identifier, and so every link
   * to it, stays.
   */
  updateRecipe(id: string, recipe: Recipe, now?: Date): Promise<Product | null>;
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
      return objectId === null ? null : byFilter({ _id: objectId });
    },

    async byBarcode(barcode) {
      return byFilter({ barcode });
    },

    async byIds(ids) {
      const objectIds = ids
        .map(toObjectId)
        .filter((objectId) => objectId !== null);

      if (objectIds.length === 0) {
        return new Map();
      }

      const documents = await collection
        .find({ _id: { $in: objectIds } })
        .toArray();

      return new Map(
        documents.map((document) => {
          const product = toProduct(document);
          return [product.id, product];
        }),
      );
    },

    async idsInCategory(query) {
      const filter: Filter<ProductDocument> = { category: query.category };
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
          { $match: { _id: { $in: objectIds } } },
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
      const filter = filterOf(query);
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
      const updated = await collection.findOneAndUpdate(
        filter,
        {
          $set: { ...product, updatedAt: now },
          $setOnInsert: { _id: newObjectId(), createdAt: now },
        },
        { upsert: true, returnDocument: "after" },
      );

      if (updated === null) {
        // `returnDocument: "after"` with `upsert` always answers a document; this is
        // here so the contract of the method holds without a non-null assertion.
        const stored = await collection.findOne(filter);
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
        { _id: objectId },
        { $set: { recipe, updatedAt: now } },
        { returnDocument: "after" },
      );

      return updated === null ? null : toProduct(updated);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
