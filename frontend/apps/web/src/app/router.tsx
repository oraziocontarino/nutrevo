/**
 * The routes of the web application.
 *
 * The five destinations of the architecture sit at the top; the product sheet,
 * the method page and the sign-in page hang off them; favourites, preferences and
 * the administration panel are behind their guard. Every path is written once, in
 * `paths.ts`.
 */
import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppLayout } from "./AppLayout";
import { RequireAdmin, RequireAuth } from "./guards";
import { paths } from "./paths";
import { AdminScreen } from "../screens/AdminScreen";
import { AlternativesScreen } from "../screens/AlternativesScreen";
import { FavoritesScreen } from "../screens/FavoritesScreen";
import { HistoryScreen } from "../screens/HistoryScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { LookupScreen } from "../screens/LookupScreen";
import { MethodScreen } from "../screens/MethodScreen";
import { PreferencesScreen } from "../screens/PreferencesScreen";
import { ProductScreen } from "../screens/ProductScreen";
import { RankingScreen, RankingsScreen } from "../screens/RankingsScreen";
import { ScanScreen } from "../screens/ScanScreen";
import { SearchScreen } from "../screens/SearchScreen";

export const router = createBrowserRouter([
  {
    path: paths.home,
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to={paths.search} replace /> },
      { path: paths.search, element: <SearchScreen /> },
      { path: paths.lookup, element: <LookupScreen /> },
      { path: paths.scan, element: <ScanScreen /> },
      { path: paths.rankings, element: <RankingsScreen /> },
      { path: paths.rankingPattern, element: <RankingScreen /> },
      { path: paths.history, element: <HistoryScreen /> },
      { path: paths.alternatives, element: <AlternativesScreen /> },
      {
        path: paths.productAlternativesPattern,
        element: <AlternativesScreen />,
      },
      { path: paths.productPattern, element: <ProductScreen /> },
      { path: paths.method, element: <MethodScreen /> },
      { path: paths.login, element: <LoginScreen /> },
      {
        path: paths.favorites,
        element: (
          <RequireAuth>
            <FavoritesScreen />
          </RequireAuth>
        ),
      },
      {
        path: paths.preferences,
        element: (
          <RequireAuth>
            <PreferencesScreen />
          </RequireAuth>
        ),
      },
      {
        path: paths.admin,
        element: (
          <RequireAdmin>
            <AdminScreen />
          </RequireAdmin>
        ),
      },
      { path: "*", element: <Navigate to={paths.search} replace /> },
    ],
  },
]);
