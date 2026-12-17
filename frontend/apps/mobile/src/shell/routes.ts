/**
 * Every destination of the mobile application, written once.
 *
 * Two navigators, and the split between them is the architecture's: the **five
 * destinations** (Cerca · Classifiche · Scansiona · I miei prodotti · Profilo)
 * are the bottom bar, everything else is a card pushed on the stack that holds
 * the bar. The web says the same thing with `paths.ts` and a side rail, and the
 * three decisions behind that list are the same on both sides:
 *   · «Alternative» is no longer a destination — without a product that page is
 *     empty by definition, so it is reached from a product sheet and nowhere
 *     else;
 *   · cronologia and preferiti answer the same question and became the two tabs
 *     of «I miei prodotti»;
 *   · preferenze, metodo, tema e sessione si sono raccolti sotto «Profilo».
 *
 * The administration panel is a card on the stack too, not a destination: it is
 * entered from «Profilo», and only by an administrator.
 *
 * **The filters of a list travel in the route's parameters**, which is what the
 * query string is on the web: a filter that does not survive a remount, and that
 * the back button cannot undo, is not a filter. The parameters are written and
 * read back by `productFilters.ts` of business-logic — the same module the web
 * uses — so the two platforms cannot drift into two serialisations. That is also
 * why the type below is a plain record of strings: it is exactly what
 * `productFiltersToParams` returns, and react-navigation only stores values it
 * can serialise.
 */
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import type { ProductCategory, Species } from "@nutrevo/contracts";

/**
 * The filters as they sit in a route: the output of `productFiltersToParams`,
 * widened to `undefined` because `setParams` **merges**. A dimension the reader
 * has just cleared has to be written as an explicit `undefined`, or the old
 * value would survive the merge and a filter would become impossible to remove.
 */
export type FilterRouteParams = Readonly<Record<string, string | undefined>>;

/** Which of the two lists of «I miei prodotti» is open. */
export const MINE_HISTORY = "history";
export const MINE_FAVORITES = "favorites";
export type MineTabKey = typeof MINE_HISTORY | typeof MINE_FAVORITES;

/** The five destinations. The order is the order of the bar. */
export type TabParamList = {
  SearchTab: FilterRouteParams | undefined;
  RankingsTab: FilterRouteParams | undefined;
  ScanTab: undefined;
  // The open tab is a parameter rather than local state for the same reason the
  // web gives each tab its own address: a tab that does not survive a remount
  // sends the reader back to the first list every time they come back.
  MineTab: { tab?: MineTabKey } | undefined;
  ProfileTab: undefined;
};

/** The bar itself, plus every detail screen pushed over it. */
export type RootStackParamList = {
  Tabs: undefined;
  Lookup: { query?: string } | undefined;
  Product: { productId: string };
  ProductAlternatives: { productId: string };
  // A ranking is the pair (category, species): both travel, the way the web
  // carries both in its path. Half a pair is not a ranking.
  Ranking: { categoryKey: ProductCategory; species: Species };
  Method: undefined;
  Login: undefined;
  Register: undefined;
  Preferences: undefined;
  // The animals of the family: private, entered from «Profilo».
  Pets: undefined;
  Admin: undefined;
  AdminProduct: { productId: string };
  // Cataloguing a product by hand: no parameter, the draft is the form's own.
  AdminProductCreate: undefined;
};

export type AppNavigation = NativeStackNavigationProp<RootStackParamList>;

/**
 * The root stack's navigator, from anywhere below it — a tab screen included,
 * because the bar is itself one of its screens.
 */
export function useAppNavigation(): AppNavigation {
  return useNavigation<AppNavigation>();
}
