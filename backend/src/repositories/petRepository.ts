/**
 * The pets, as Mongo keeps them.
 *
 * **The owner is part of every query**, not checked afterwards: `findForUser`,
 * `replace` and `remove` all filter on `{ _id, userId }`, so somebody else's pet reads
 * exactly like one that does not exist and the route cannot forget to compare. The
 * `userId` is stored and never returned: `Pet` has no owner field.
 */
import type { Collection, Db } from "mongodb";
import { PetSchema, type CreatePetRequest, type Pet } from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import {
  idOf,
  newObjectId,
  parseStored,
  toIsoDateTime,
  toObjectId,
} from "./documentId.js";

/** What a pet is made of when a person writes it: the request, as the contract has it. */
export type NewPet = CreatePetRequest;

/** A pet as the collection stores it. */
interface PetDocument {
  _id: ReturnType<typeof newObjectId>;
  userId: string;
  name: string;
  species: Pet["species"];
  birthDate: string;
  weightKg: number;
  targets: Pet["targets"];
  icon: Pet["icon"];
  createdAt: Date;
  updatedAt: Date;
}

/** The document as the contract reads it. */
function toPet(document: PetDocument): Pet {
  return parseStored(PetSchema, {
    id: idOf(document),
    name: document.name,
    species: document.species,
    birthDate: document.birthDate,
    weightKg: document.weightKg,
    targets: document.targets,
    icon: document.icon,
    createdAt: toIsoDateTime(document.createdAt),
    updatedAt: toIsoDateTime(document.updatedAt),
  });
}

/** Everything the routes do with the pets. */
export interface PetRepository {
  insert(userId: string, pet: NewPet, now?: Date): Promise<Pet>;
  /** The whole family of the user, oldest member first. */
  listForUser(userId: string): Promise<Pet[]>;
  /** The pet, or `null` when it does not exist **or is somebody else's**. */
  findForUser(userId: string, petId: string): Promise<Pet | null>;
  /** The pet as it is now, or `null` when it is not the user's. */
  replace(
    userId: string,
    petId: string,
    pet: NewPet,
    now?: Date,
  ): Promise<Pet | null>;
  /** Whether a row was removed. */
  remove(userId: string, petId: string): Promise<boolean>;
  count(): Promise<number>;
}

/** The repository of `nv_pets`. */
export function createPetRepository(db: Db): PetRepository {
  const collection: Collection<PetDocument> = db.collection(COLLECTIONS.pets);

  return {
    async insert(userId, pet, now = new Date()) {
      const document: PetDocument = {
        _id: newObjectId(),
        userId,
        ...pet,
        createdAt: now,
        updatedAt: now,
      };
      await collection.insertOne(document);
      return toPet(document);
    },

    async listForUser(userId) {
      const documents = await collection
        .find({ userId })
        .sort({ createdAt: 1, _id: 1 })
        .toArray();
      return documents.map(toPet);
    },

    async findForUser(userId, petId) {
      const _id = toObjectId(petId);
      if (_id === null) {
        return null;
      }
      const document = await collection.findOne({ _id, userId });
      return document === null ? null : toPet(document);
    },

    async replace(userId, petId, pet, now = new Date()) {
      const _id = toObjectId(petId);
      if (_id === null) {
        return null;
      }
      const document = await collection.findOneAndUpdate(
        { _id, userId },
        // Every field of the pet is written, so what the body leaves out does not
        // survive. `createdAt` is not in the update: it is when the pet joined.
        { $set: { ...pet, updatedAt: now } },
        { returnDocument: "after" },
      );
      return document === null ? null : toPet(document);
    },

    async remove(userId, petId) {
      const _id = toObjectId(petId);
      if (_id === null) {
        return false;
      }
      const result = await collection.deleteOne({ _id, userId });
      return result.deletedCount === 1;
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
