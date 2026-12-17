/**
 * `pets` — the animals of the signed in user's family.
 *
 * Every route declares `config: { auth: "user" }` and **no path carries a user
 * identifier**: the owner is the token. The repository asks for `{ _id, userId }` in
 * one query, so the pet of somebody else answers `404 pet_not_found` — never `403`,
 * which would tell a stranger that the identifier exists.
 *
 * There is no service in between: nothing here is a rule of the domain beyond what the
 * schemas already say, and a service that forwards one call would be a file that does
 * nothing.
 */
import {
  CreatePetRequestSchema,
  ListPetsResponseSchema,
  PetPathParamsSchema,
  PetSchema,
  ProblemSchema,
  UpdatePetRequestSchema,
  ValidationProblemSchema,
  z,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { AppError } from "../plugins/errorHandler.js";
import { userOf } from "./currentUser.js";

/** The body of a `204`, which is no body at all. See `routes/me.ts`. */
const NoContentSchema = z.null();

/** The routes of the `pets` tag. */
export const petRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/api/pets",
    {
      config: { auth: "user" },
      schema: {
        operationId: "listPets",
        tags: ["pets"],
        summary: "The animals of the user's family",
        response: {
          200: ListPetsResponseSchema,
          401: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => ({
      items: await app.repositories.pets.listForUser(userOf(request).id),
    }),
  );

  app.post(
    "/api/pets",
    {
      config: { auth: "user" },
      schema: {
        operationId: "createPet",
        tags: ["pets"],
        summary: "Add an animal to the family",
        body: CreatePetRequestSchema,
        response: {
          201: PetSchema,
          401: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      const pet = await app.repositories.pets.insert(
        userOf(request).id,
        request.body,
      );
      return reply.status(201).send(pet);
    },
  );

  app.get(
    "/api/pets/:petId",
    {
      config: { auth: "user" },
      schema: {
        operationId: "getPet",
        tags: ["pets"],
        summary: "One animal of the family",
        params: PetPathParamsSchema,
        response: {
          200: PetSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => {
      const pet = await app.repositories.pets.findForUser(
        userOf(request).id,
        request.params.petId,
      );
      if (pet === null) {
        throw new AppError("pet_not_found");
      }
      return pet;
    },
  );

  app.put(
    "/api/pets/:petId",
    {
      config: { auth: "user" },
      schema: {
        operationId: "updatePet",
        tags: ["pets"],
        summary: "Change an animal of the family",
        params: PetPathParamsSchema,
        body: UpdatePetRequestSchema,
        response: {
          200: PetSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => {
      const pet = await app.repositories.pets.replace(
        userOf(request).id,
        request.params.petId,
        request.body,
      );
      if (pet === null) {
        throw new AppError("pet_not_found");
      }
      return pet;
    },
  );

  app.delete(
    "/api/pets/:petId",
    {
      config: { auth: "user" },
      schema: {
        operationId: "deletePet",
        tags: ["pets"],
        summary: "Take an animal out of the family",
        params: PetPathParamsSchema,
        response: {
          204: NoContentSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      const removed = await app.repositories.pets.remove(
        userOf(request).id,
        request.params.petId,
      );
      if (!removed) {
        throw new AppError("pet_not_found");
      }
      return reply.status(204).send(null);
    },
  );
};
