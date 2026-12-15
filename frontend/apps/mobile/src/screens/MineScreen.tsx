/**
 * «I miei prodotti» — history and favourites under one destination.
 *
 * They used to be two of the five places in the navigation, and they answer the
 * same question: what have I already looked at. Joined here, they free a slot
 * for «Profilo» and stop the reader choosing between two words that mean nearly
 * the same thing. The web says exactly this with two addresses under
 * `/i-miei-prodotti`.
 *
 * Which of the two is open is a **route parameter**, not local state: a tab the
 * reader left on «Preferiti» has to still be on «Preferiti» when they come back
 * from a product sheet, and a tab that does not survive a remount sends them
 * back to the first list every time.
 *
 * `Tabs` renders only the selected panel, so only one of the two lists is ever
 * fetched. The sign-in invitation sits **inside** each panel rather than around
 * the whole screen: the tabs stay usable, and the sentence says which of the two
 * lists is behind the door.
 */
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import { Tabs } from "@nutrevo/design-system/mobile";
import { it } from "../i18n/it";
import {
  MINE_FAVORITES,
  MINE_HISTORY,
  type MineTabKey,
  type TabParamList,
} from "../shell/routes";
import { FavoritesScreen } from "./FavoritesScreen";
import { HistoryScreen } from "./HistoryScreen";
import { Screen, ScreenHeader } from "../components/Screen";

export type MineScreenProps = BottomTabScreenProps<TabParamList, "MineTab">;

/**
 * Anything the parameter does not spell correctly means the first tab. It takes
 * a bare `string` so that both callers fit without a cast: the parameter, which
 * a deep link or an older build may have written anything into, and `Tabs`,
 * whose `onSelectionChange` speaks in plain keys.
 */
function tabOf(raw: string | undefined): MineTabKey {
  return raw === MINE_FAVORITES ? MINE_FAVORITES : MINE_HISTORY;
}

export function MineScreen({ route, navigation }: MineScreenProps) {
  const selectedKey = tabOf(route.params?.tab);

  return (
    <Screen>
      <ScreenHeader title={it.mine.title} description={it.mine.description} />

      <Tabs
        label={it.mine.tabsLabel}
        selectedKey={selectedKey}
        onSelectionChange={(key) => {
          navigation.setParams({ tab: tabOf(key) });
        }}
        items={[
          {
            id: MINE_HISTORY,
            label: it.nav.history,
            content: <HistoryScreen />,
          },
          {
            id: MINE_FAVORITES,
            label: it.nav.favorites,
            content: <FavoritesScreen />,
          },
        ]}
      />
    </Screen>
  );
}
