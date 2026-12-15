/**
 * «I miei prodotti» — history and favourites under one destination.
 *
 * They used to be two of the five places in the navigation, and they answer the
 * same question: what have I already looked at. Joined here, they free a slot
 * for «Profilo» and stop the reader choosing between two words that mean nearly
 * the same thing.
 *
 * The two tabs are real routes, `/i-miei-prodotti/cronologia` and
 * `/i-miei-prodotti/preferiti`: a tab that cannot be sent in a link is not a
 * page. RAC mounts only the selected panel, so only one of the two lists is
 * ever fetched.
 *
 * The sign-in invitation sits inside each panel rather than around the whole
 * screen: the tabs stay usable, and the sentence says which list is behind the
 * door.
 */
import { useLocation, useNavigate } from "react-router-dom";
import { Tabs } from "@nutrevo/design-system/web";
import { it } from "../i18n/it";
import { paths } from "../app/paths";
import { RequireAuth } from "../app/guards";
import { ScreenHeader } from "../components/ProductCard";
import { FavoritesScreen } from "./FavoritesScreen";
import { HistoryScreen } from "./HistoryScreen";
import "./screens.css";

const HISTORY = "history";
const FAVORITES = "favorites";

export function MineScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const selectedKey =
    location.pathname === paths.mineFavorites ? FAVORITES : HISTORY;

  return (
    <>
      <ScreenHeader title={it.mine.title} description={it.mine.description} />

      <Tabs
        label={it.mine.tabsLabel}
        selectedKey={selectedKey}
        onSelectionChange={(key) => {
          void navigate(
            key === FAVORITES ? paths.mineFavorites : paths.mineHistory,
          );
        }}
        items={[
          {
            id: HISTORY,
            label: it.nav.history,
            content: (
              <RequireAuth signInTitle={it.auth.historyTitle}>
                <HistoryScreen showHeader={false} />
              </RequireAuth>
            ),
          },
          {
            id: FAVORITES,
            label: it.nav.favorites,
            content: (
              <RequireAuth signInTitle={it.auth.favoritesTitle}>
                <FavoritesScreen showHeader={false} />
              </RequireAuth>
            ),
          },
        ]}
      />
    </>
  );
}
