/**
 * Le due strade devono finire nello stesso posto.
 *
 * Un campo può essere rifiutato dallo schema nel browser (`contractResolver`) o dal
 * server con un `422` (`applyValidationProblem`). Sono due percorsi diversi scritti
 * in due pacchetti diversi, ed è esattamente il punto in cui un progetto comincia a
 * dire due frasi per la stessa regola.
 *
 * Qui si prova che arrivano alla **stessa chiave e agli stessi parametri**. La frase
 * viene dopo ed è una funzione pura della chiave (`@nutrevo/i18n`, il suo test di
 * copertura): stessa chiave, stessa frase. Il confronto non si può fare qui perché
 * `business-logic` non conosce `i18n`, ed è la direzione delle dipendenze del
 * progetto, non una dimenticanza.
 */
import {
  CreatePetRequestSchema,
  validationMessageOf,
  type ValidationIssue,
} from "@nutrevo/contracts";
import { describe, expect, it, vi } from "vitest";
import { applyValidationProblem } from "./applyValidationProblem.js";
import { contractResolver } from "./contractResolver.js";
import { fieldMessageOf, type FieldMessage } from "./fieldMessage.js";

interface PetForm extends Record<string, unknown> {
  name: string;
  birthDate: string;
}

/** Quello che il browser mette sotto il campo, passando dal resolver. */
async function fromResolver(
  values: Record<string, unknown>,
  field: string,
): Promise<FieldMessage | undefined> {
  const resolve = contractResolver<PetForm>(CreatePetRequestSchema);
  const result = await resolve(values, undefined, {
    fields: {},
    shouldUseNativeValidation: false,
  });
  // `FieldErrors` è un albero tipato sui campi; qui serve solo leggere un nodo
  // per nome, ed è quello che fa questa lettura, senza toccare il tipo.
  const node: unknown = Object.getOwnPropertyDescriptor(
    result.errors,
    field,
  )?.value;
  return fieldMessageOf(
    typeof node === "object" && node !== null
      ? (node as { message?: string; type?: string })
      : undefined,
  );
}

/** Quello che il server manda per lo stesso campo, come lo costruisce il backend. */
function serverIssue(
  path: string,
  issue: Parameters<typeof validationMessageOf>[0],
): ValidationIssue {
  const message = validationMessageOf(issue);
  return {
    path,
    code: issue.code,
    key: message.key,
    params: message.params,
    debugMessage: "whatever Zod wrote in English",
  };
}

/** Quello che il form mette sotto il campo dopo un `422`. */
function from422(
  issues: ValidationIssue[],
  field: string,
): FieldMessage | undefined {
  const setError = vi.fn();
  const taken = applyValidationProblem<PetForm>(
    "createPet",
    {
      status: 422,
      data: {
        type: "https://nutrevo.local/problems/validation_failed",
        title: "Validation failed",
        status: 422,
        code: "validation_failed",
        issues,
      },
    },
    setError,
  );
  expect(taken).toBe(true);
  const call = setError.mock.calls.find(([name]) => name === field);
  return call === undefined ? undefined : fieldMessageOf(call[1]);
}

describe("il resolver del client e il 422 del server", () => {
  it("danno la stessa cosa per lo stesso campo e la stessa regola", async () => {
    const fromClient = await fromResolver(
      { name: "", birthDate: "2019-05-14", weightKg: 4, species: "cat" },
      "name",
    );

    expect(fromClient).toEqual({
      kind: "validation",
      key: "string.required",
      params: { minimum: 1 },
    });
    expect(
      from422(
        [
          serverIssue("name", {
            code: "too_small",
            origin: "string",
            minimum: 1,
          }),
        ],
        "name",
      ),
    ).toEqual(fromClient);
  });

  it("porta la regola del dominio, non il codice generico di Zod", async () => {
    const fromClient = await fromResolver(
      { name: "Milo", birthDate: "2999-01-01", weightKg: 4, species: "cat" },
      "birthDate",
    );

    expect(fromClient).toEqual({
      kind: "validation",
      key: "pet.birthDate.future",
      params: {},
    });
    expect(
      from422(
        [
          serverIssue("birthDate", {
            code: "custom",
            message: "pet.birthDate.future",
          }),
        ],
        "birthDate",
      ),
    ).toEqual(fromClient);
  });

  it("una chiave che il client non conosce diventa quella generica, mai l'inglese", () => {
    expect(
      from422(
        [
          {
            path: "name",
            code: "too_small",
            // Un server più nuovo di questa applicazione.
            key: "something.the.client.has.never.heard.of",
            params: { minimum: 3 },
            debugMessage: "Too small: expected string to have >=3 characters",
          },
        ],
        "name",
      ),
    ).toEqual({ kind: "validation", key: "value.invalid", params: {} });
  });

  it("un minimo e un massimo non danno la stessa frase, e portano il numero giusto", () => {
    const tooShort = from422(
      [
        serverIssue("name", {
          code: "too_small",
          origin: "string",
          minimum: 3,
        }),
      ],
      "name",
    );
    const tooLong = from422(
      [serverIssue("name", { code: "too_big", origin: "string", maximum: 40 })],
      "name",
    );

    expect(tooShort).toEqual({
      kind: "validation",
      key: "string.tooShort",
      params: { minimum: 3 },
    });
    expect(tooLong).toEqual({
      kind: "validation",
      key: "string.tooLong",
      params: { maximum: 40 },
    });
  });
});
