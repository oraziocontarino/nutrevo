/**
 * The world a test starts in: somebody is signed in, the catalogue holds the one
 * product the factories build, and everything that belongs to the reader is empty.
 *
 * Every mock here is at `priority: 0` and holds no state, so the same objects can be
 * installed by every test without one leaking into the next. A test adds its own
 * mocks **at the end** of the list: at equal priority the last registered one wins,
 * which is how a scenario is covered without being rewritten.
 *
 * The session itself is not a mock: it is parked in the browser by `seedSession`,
 * because that is where the app looks for it.
 */
import {
  addFavoriteMock,
  authProvidersMock,
  capabilitiesMock,
  currentUserMock,
  deleteHistoryEntryMock,
  dietaryPreferencesMock,
  listFavoritesMock,
  listHistoryMock,
  listProductsMock,
  loginMock,
  productAlternativesMock,
  productEvaluationMock,
  productMock,
  rankingCategoriesMock,
  rankingMock,
  recordHistoryEntryMock,
  removeFavoriteMock,
  updateDietaryPreferencesMock,
} from "../endpoints";
import { aProduct } from "../factories/product";
import { aUser } from "../factories/auth";
import type { AnyMock } from "../types";

export const baseScenario: readonly AnyMock[] = [
  // auth. The providers are asked by the sign in and sign up screens before they
  // draw themselves, and a session that ends lands on one of the two: without this
  // brick a test that is about something else fails on a call nobody foresaw.
  loginMock(),
  authProvidersMock(),
  currentUserMock(aUser()),

  // what the installation can do: public, read by whoever draws a feature
  capabilitiesMock(),

  // catalogue
  listProductsMock([aProduct()]),
  productMock(),
  productEvaluationMock(),
  productAlternativesMock([]),

  // discovery
  rankingCategoriesMock([]),
  rankingMock([]),

  // me
  listFavoritesMock([]),
  addFavoriteMock(),
  removeFavoriteMock(),
  listHistoryMock([]),
  recordHistoryEntryMock(),
  deleteHistoryEntryMock(),
  dietaryPreferencesMock(),
  updateDietaryPreferencesMock(),
];
