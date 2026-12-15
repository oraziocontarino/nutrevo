/**
 * Nobody is signed in: the public half of the API answers, everything behind a token
 * answers `401`.
 *
 * It is the honest shape of that world, and it has a consequence worth knowing: a
 * screen that reads the favourites or the history while signed out gets a `401`, the
 * middleware ends the session and the reader lands on the sign in page. Use this
 * scenario on the screens that ask for nothing of the reader's — the search, the
 * assisted search, the rankings — and `baseScenario` everywhere else.
 */
import {
  authProvidersMock,
  listProductsMock,
  loginMock,
  productAlternativesMock,
  productEvaluationMock,
  productMock,
  rankingCategoriesMock,
  rankingMock,
  signedOutMeMocks,
} from "../endpoints";
import { aProduct } from "../factories/product";
import type { AnyMock } from "../types";

export const loggedOutScenario: readonly AnyMock[] = [
  loginMock(),
  // Two providers configured. A test that wants the other world — a deployment with
  // no keys at all — appends `authProvidersMock([])`, which wins at equal priority.
  authProvidersMock(),
  listProductsMock([aProduct()]),
  productMock(),
  productEvaluationMock(),
  productAlternativesMock([]),
  rankingCategoriesMock([]),
  rankingMock([]),
  ...signedOutMeMocks(),
];
