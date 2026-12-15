/**
 * The navigation of the mobile application: the bottom bar of the five
 * destinations, and the stack that pushes everything else over it.
 *
 * The five are **Cerca · Classifiche · Scansiona · I miei prodotti · Profilo**,
 * in that order, and the web shows exactly the same five in its side rail. Three
 * decisions are built into that list and each is written where it happened:
 *   · «Alternative» is no longer a destination (`AlternativesScreen.tsx`);
 *   · cronologia and preferiti are the two tabs of «I miei prodotti»
 *     (`MineScreen.tsx`);
 *   · preferenze, metodo, tema e sessione stanno sotto «Profilo»
 *     (`ProfileScreen.tsx`).
 * The **administration panel does not exist here**: approving a proposed change
 * is web-only, and leaving it out is the design, not an omission.
 *
 * **Scansiona is the middle destination and is drawn larger and raised.** The
 * barcode is a first class way in, not the third item of a list, and an odd
 * number of destinations exists so that it can be the middle one — the place a
 * thumb reaches without moving the hand. The same emphasis is in the web rail.
 *
 * **The bar is the design system's `TabBar`, not react-navigation's.** The
 * navigator keeps the routing and the state; the drawing is ours, which is how
 * the two platforms stay recognisable and how the middle destination can be
 * raised at all. `tabBar` is the supported seam for exactly this.
 *
 * **The safe area is decided here**, because React Native has no `env()` and
 * `AppBar`, `TabBar` and `Sheet` take the inset as a number: the application
 * owns the provider, so the application is the only thing that can answer.
 *
 * There is no header on the tab screens: each one draws its own heading, and a
 * navigator header over a `ScreenHeader` says the same word twice.
 *
 * The folder is `src/shell`, not `src/app` as on the web, and the difference is
 * not a whim: Expo claims `src/app` for Expo Router's file-based routing and
 * announces «Using src/app as the root directory for Expo Router» the moment it
 * sees one. We navigate explicitly, here, so the folder has another name rather
 * than a convention quietly taking it over.
 */
import { NavigationContainer, type Theme } from "@react-navigation/native";
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from "@react-navigation/bottom-tabs";
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from "@react-navigation/native-stack";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AppBar,
  Avatar,
  TabBar,
  useTheme,
} from "@nutrevo/design-system/mobile";
import type { IconName } from "@nutrevo/design-system/mobile";
import { radii, spacing, typography } from "@nutrevo/design-system/tokens";
import type { Theme as NutrevoTheme } from "@nutrevo/design-system/tokens";
import { useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { ApiErrorBridge } from "./ApiErrorBridge";
import { navigationRef } from "./navigationRef";
import type { RootStackParamList, TabParamList } from "./routes";
import { LoginScreen } from "../screens/LoginScreen";
import { LookupScreen } from "../screens/LookupScreen";
import { MethodScreen } from "../screens/MethodScreen";
import { MineScreen } from "../screens/MineScreen";
import { PreferencesScreen } from "../screens/PreferencesScreen";
import { ProductScreen } from "../screens/ProductScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { RankingScreen, RankingsScreen } from "../screens/RankingsScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { ScanScreen } from "../screens/ScanScreen";
import { SearchScreen } from "../screens/SearchScreen";
import { AlternativesScreen } from "../screens/AlternativesScreen";

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

/** The destination whose icon is raised: the middle one, and only that one. */
const SCAN_KEY = "ScanTab";

/** The five, in the order of the bar. `ScanTab` is third of five on purpose. */
const destinations: readonly {
  readonly key: keyof TabParamList;
  readonly label: string;
  readonly icon: IconName;
}[] = [
  { key: "SearchTab", label: it.nav.search, icon: "search" },
  { key: "RankingsTab", label: it.nav.rankings, icon: "ranking" },
  { key: SCAN_KEY, label: it.nav.scan, icon: "scan" },
  { key: "MineTab", label: it.nav.mine, icon: "history" },
  { key: "ProfileTab", label: it.nav.profile, icon: "user" },
];

/** The push from a product sheet, which is the only way into this screen. */
function ProductAlternativesScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, "ProductAlternatives">) {
  return <AlternativesScreen productId={route.params.productId} />;
}

/**
 * The bar itself: our `TabBar`, driven by the navigator's state.
 *
 * `renderItem` is where the middle destination gets its emphasis — a raised,
 * outlined disc behind the icon — and where a press becomes a navigation. The
 * accessible name and the selected state are the `Pressable`'s, because the
 * design system's fallback rendering is replaced here, not wrapped.
 */
function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const selected = state.routes[state.index];

  return (
    <TabBar
      label={it.nav.tabBar}
      safeAreaInset={insets.bottom}
      {...(selected === undefined ? {} : { selectedKey: selected.name })}
      items={destinations.map((destination) => ({
        key: destination.key,
        label: destination.label,
        icon: destination.icon,
      }))}
      renderItem={({ item, isSelected, style, children }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.label}
          accessibilityState={{ selected: isSelected }}
          onPress={() => {
            navigation.navigate(item.key);
          }}
          style={style}
        >
          {item.key === SCAN_KEY ? (
            <View
              accessible={false}
              style={[
                styles.scan,
                {
                  // The emphasis is the disc, not another colour: whether this
                  // destination is the current one is already told by the
                  // indicator bar, the tint and the weight of the label, all
                  // three of them the `TabBar`'s. One more colour here would
                  // say the same thing a fourth time, and say it only to
                  // whoever can see it.
                  backgroundColor: theme.colors.surfaceSunken,
                  borderColor: theme.colors.accent,
                  borderWidth: theme.borderWidths.thick,
                },
              ]}
            >
              {children}
            </View>
          ) : (
            children
          )}
        </Pressable>
      )}
    />
  );
}

/** One or two letters for the avatar: the name itself is read out next to it. */
function initialsOf(displayName: string): string {
  return displayName
    .split(" ")
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join("");
}

/**
 * The bar across the top of the five destinations.
 *
 * The tab screens carry no navigator header — each draws its own heading, and
 * two headings is one too many — so this is what reserves the notch. It is the
 * design system's `AppBar`, with the inset this application reads and passes
 * down, and it is the twin of the phone-width bar of the web layout.
 */
function Tabs() {
  const insets = useSafeAreaInsets();
  const { isAuthenticated, user } = useSession();

  return (
    <View style={styles.tabs}>
      <AppBar
        safeAreaInset={insets.top}
        title={it.app.name}
        end={
          isAuthenticated && user !== null ? (
            <Avatar
              initials={initialsOf(user.displayName)}
              label={user.displayName}
              size="sm"
            />
          ) : null
        }
      />
      <TabsNavigator />
    </View>
  );
}

function TabsNavigator() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={AppTabBar}>
      <Tab.Screen name="SearchTab" component={SearchScreen} />
      <Tab.Screen name="RankingsTab" component={RankingsScreen} />
      <Tab.Screen name="ScanTab" component={ScanScreen} />
      <Tab.Screen name="MineTab" component={MineScreen} />
      <Tab.Screen name="ProfileTab" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

/** Our tokens in the shape react-navigation wants. */
function navigationTheme(theme: NutrevoTheme): Theme {
  return {
    dark: theme.name === "dark",
    colors: {
      primary: theme.colors.accent,
      background: theme.colors.surface,
      card: theme.colors.surfaceRaised,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.accent,
    },
    fonts: {
      regular: { fontFamily: typography.family.sans, fontWeight: "400" },
      medium: { fontFamily: typography.family.sans, fontWeight: "500" },
      bold: { fontFamily: typography.family.sans, fontWeight: "700" },
      heavy: { fontFamily: typography.family.sans, fontWeight: "800" },
    },
  };
}

export function Navigation() {
  const theme = useTheme();

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme(theme)}>
      <Stack.Navigator
        screenOptions={{
          headerTitleStyle: { fontFamily: typography.family.sans },
          headerBackButtonDisplayMode: "minimal",
        }}
      >
        {/* The bar carries no header: every destination draws its own heading. */}
        <Stack.Screen
          name="Tabs"
          component={Tabs}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Lookup"
          component={LookupScreen}
          options={{ title: it.nav.lookup }}
        />
        <Stack.Screen
          name="Product"
          component={ProductScreen}
          options={{ title: it.nav.product }}
        />
        <Stack.Screen
          name="ProductAlternatives"
          component={ProductAlternativesScreen}
          options={{ title: it.nav.alternatives }}
        />
        <Stack.Screen
          name="Ranking"
          component={RankingScreen}
          options={{ title: it.nav.ranking }}
        />
        <Stack.Screen
          name="Method"
          component={MethodScreen}
          options={{ title: it.nav.method }}
        />
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ title: it.nav.login }}
        />
        <Stack.Screen
          name="Register"
          component={RegisterScreen}
          options={{ title: it.nav.register }}
        />
        <Stack.Screen
          name="Preferences"
          component={PreferencesScreen}
          options={{ title: it.nav.preferences }}
        />
      </Stack.Navigator>

      {/* Over every screen, because an error can arrive on any of them. */}
      <ApiErrorBridge />
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1 },
  scan: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xxs,
    // The disc's own geometry: wider than the icon, so it reads as raised.
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
});
