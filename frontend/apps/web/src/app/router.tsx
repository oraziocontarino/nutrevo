/**
 * The routes of the web application.
 *
 * Five destinations at the top — Cerca, Classifiche, Scansiona, I miei prodotti,
 * Profilo — and everything else hanging off them. Three things moved, and the
 * reasons are written where they happened:
 *   · «Alternative» has no entry without a product (`paths.ts`);
 *   · history and favourites became the two tabs of «I miei prodotti»
 *     (`MineScreen.tsx`);
 *   · preferences, method, theme and administration gathered under «Profilo»
 *     (`ProfileScreen.tsx`).
 * The addresses those pages used to live at are kept as redirects: they are in
 * somebody's bookmarks.
 *
 * The whole way in and out of an account is registered next to `login`:
 * registration, the two halves of a forgotten password, the change of password —
 * the only one of them behind `RequireAuth`, because it changes the password of
 * whoever is signed in — and the page the identity providers send the user back
 * to.
 */
import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppLayout } from "./AppLayout";
import { RequireAdmin, RequireAuth } from "./guards";
import { paths } from "./paths";
import { AdminProductCreateScreen } from "../screens/AdminProductCreateScreen";
import { AdminProductScreen } from "../screens/AdminProductScreen";
import { AdminScreen } from "../screens/AdminScreen";
import { AlternativesScreen } from "../screens/AlternativesScreen";
import { ChangePasswordScreen } from "../screens/ChangePasswordScreen";
import { ForgotPasswordScreen } from "../screens/ForgotPasswordScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { LookupScreen } from "../screens/LookupScreen";
import { MethodScreen } from "../screens/MethodScreen";
import { MineScreen } from "../screens/MineScreen";
import { OAuthCallbackScreen } from "../screens/OAuthCallbackScreen";
import { PetsScreen } from "../screens/PetsScreen";
import { PreferencesScreen } from "../screens/PreferencesScreen";
import { ProductScreen } from "../screens/ProductScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { RankingScreen, RankingsScreen } from "../screens/RankingsScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { ResetPasswordScreen } from "../screens/ResetPasswordScreen";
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

      // «I miei prodotti»: the bare address picks the first tab, so the URL in
      // the bar always says which of the two lists is on screen. The whole
      // screen is private — both lists are the reader's own — so the guard is
      // here and not inside the tab panels. The bare address is left unguarded
      // on purpose: it is a redirect, and letting it land on the tab first makes
      // `/i-miei-prodotti/cronologia` the address the reader is brought back to
      // after signing in, rather than a redirect that would run again.
      {
        path: paths.mine,
        element: <Navigate to={paths.mineHistory} replace />,
      },
      {
        path: paths.mineHistory,
        element: (
          <RequireAuth>
            <MineScreen />
          </RequireAuth>
        ),
      },
      {
        path: paths.mineFavorites,
        element: (
          <RequireAuth>
            <MineScreen />
          </RequireAuth>
        ),
      },

      { path: paths.profile, element: <ProfileScreen /> },
      {
        path: paths.preferences,
        element: (
          <RequireAuth>
            <PreferencesScreen />
          </RequireAuth>
        ),
      },

      {
        path: paths.pets,
        element: (
          <RequireAuth>
            <PetsScreen />
          </RequireAuth>
        ),
      },

      {
        path: paths.productAlternativesPattern,
        element: <AlternativesScreen />,
      },
      { path: paths.productPattern, element: <ProductScreen /> },
      { path: paths.method, element: <MethodScreen /> },
      { path: paths.login, element: <LoginScreen /> },
      { path: paths.register, element: <RegisterScreen /> },
      { path: paths.forgotPassword, element: <ForgotPasswordScreen /> },
      { path: paths.resetPassword, element: <ResetPasswordScreen /> },
      {
        path: paths.changePassword,
        element: (
          <RequireAuth>
            <ChangePasswordScreen />
          </RequireAuth>
        ),
      },
      { path: paths.oauthCallbackPattern, element: <OAuthCallbackScreen /> },
      {
        path: paths.admin,
        element: (
          <RequireAdmin>
            <AdminScreen />
          </RequireAdmin>
        ),
      },
      {
        path: paths.adminProductNew,
        element: (
          <RequireAdmin>
            <AdminProductCreateScreen />
          </RequireAdmin>
        ),
      },
      {
        path: paths.adminProductPattern,
        element: (
          <RequireAdmin>
            <AdminProductScreen />
          </RequireAdmin>
        ),
      },

      // The old addresses, still answering.
      {
        path: paths.legacyHistory,
        element: <Navigate to={paths.mineHistory} replace />,
      },
      {
        path: paths.legacyFavorites,
        element: <Navigate to={paths.mineFavorites} replace />,
      },
      {
        path: paths.legacyPreferences,
        element: <Navigate to={paths.preferences} replace />,
      },

      { path: "*", element: <Navigate to={paths.search} replace /> },
    ],
  },
]);
