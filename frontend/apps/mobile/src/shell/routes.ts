/**
 * Every destination of the mobile application, written once.
 *
 * Two navigators, and the split between them is the architecture's: the **five
 * destinations** (Cronologia · Alternative · Scansiona · Classifiche · Cerca) are
 * the bottom bar, everything else is a card pushed on the stack that holds the
 * bar. The web says the same thing with `paths.ts` and a side rail.
 *
 * There is no administration panel here, and that is deliberate: approving a
 * proposed change is web-only.
 */
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import type { ProductCategory, Species } from "@nutrevo/contracts";

/** The five destinations. The order is the order of the bar. */
export type TabParamList = {
  HistoryTab: undefined;
  AlternativesTab: undefined;
  ScanTab: undefined;
  RankingsTab: undefined;
  SearchTab: undefined;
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
  Favorites: undefined;
  Preferences: undefined;
  More: undefined;
};

export type AppNavigation = NativeStackNavigationProp<RootStackParamList>;

/**
 * The root stack's navigator, from anywhere below it — a tab screen included,
 * because the bar is itself one of its screens.
 */
export function useAppNavigation(): AppNavigation {
  return useNavigation<AppNavigation>();
}
