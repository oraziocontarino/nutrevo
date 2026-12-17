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
 * **The fourth slot depends on the session, and only the fourth.** Signed in it
 * is «I miei prodotti»; signed out it is «Accedi», and the private destination
 * is not drawn at all. A door that answers «accedi prima» is a trap: either the
 * entry is there and works, or it is not there. The web rail says the same five
 * words in the same five places.
 *
 * **Scansiona is the middle destination and is drawn larger and raised.** The
 * barcode is a first class way in, not the third item of a list, and an odd
 * number of destinations exists so that it can be the middle one — the place a
 * thumb reaches without moving the hand. That is why the session swaps a slot
 * and never adds or removes one: four destinations would leave the barcode off
 * centre. The same emphasis is in the web rail.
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
import { useAppNavigation } from "./routes";
import type { RootStackParamList, TabParamList } from "./routes";
import { AdminProductCreateScreen } from "../screens/AdminProductCreateScreen";
import { AdminProductScreen } from "../screens/AdminProductScreen";
import { AdminScreen } from "../screens/AdminScreen";
import { RequireAdmin } from "./guards";
import { LoginScreen } from "../screens/LoginScreen";
import { LookupScreen } from "../screens/LookupScreen";
import { MethodScreen } from "../screens/MethodScreen";
import { MineScreen } from "../screens/MineScreen";
import { PetsScreen } from "../screens/PetsScreen";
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

/** The slot held open while the stored session is still being read back. */
const PENDING_KEY = "PendingTab";

/**
 * One slot of the bar. `target` says what a press means, and the three values
 * are the three things a slot can be: a destination of the tab navigator, a card
 * pushed on the root stack, or the placeholder described in `AppTabBar`.
 */
type Destination = {
  readonly label: string;
  readonly icon: IconName;
} & (
  | { readonly target: "tab"; readonly key: keyof TabParamList }
  | { readonly target: "stack"; readonly key: "Login" }
  | { readonly target: "pending"; readonly key: typeof PENDING_KEY }
);

/**
 * The fourth slot, the only one the session decides.
 *
 * Signed out it is the sign-in screen, and it is a **card on the root stack**,
 * not a sixth tab: registering the account screens as destinations would make
 * the list of `Screen`s change with the session, which remounts the whole tree
 * and loses every stack. The registration stays fixed; only what the bar draws
 * moves. Registration for a new reader is not a slot of its own either —
 * `LoginScreen` already carries the way over to `RegisterScreen`.
 *
 * Its glyph is `login`, never `user`: the fifth slot is «Profilo», which is the
 * person, and two neighbouring tabs drawn the same are one tab to the corner of
 * the eye. The waiting slot borrows the same glyph rather than `user` for the
 * same reason — the wait is short, but it is drawn.
 */
function sessionDestination(
  isAuthenticated: boolean,
  isLoading: boolean,
): Destination {
  if (isLoading) {
    return {
      target: "pending",
      key: PENDING_KEY,
      label: it.app.loading,
      icon: "login",
    };
  }
  return isAuthenticated
    ? { target: "tab", key: "MineTab", label: it.nav.mine, icon: "history" }
    : { target: "stack", key: "Login", label: it.nav.login, icon: "login" };
}

/** The five, in the order of the bar. `ScanTab` is third of five on purpose. */
function destinationsFor(
  isAuthenticated: boolean,
  isLoading: boolean,
): readonly Destination[] {
  return [
    { target: "tab", key: "SearchTab", label: it.nav.search, icon: "search" },
    {
      target: "tab",
      key: "RankingsTab",
      label: it.nav.rankings,
      icon: "ranking",
    },
    { target: "tab", key: SCAN_KEY, label: it.nav.scan, icon: "scan" },
    sessionDestination(isAuthenticated, isLoading),
    { target: "tab", key: "ProfileTab", label: it.nav.profile, icon: "user" },
  ];
}

/** The push from a product sheet, which is the only way into this screen. */
function GuardedAdminScreen() {
  return <RequireAdmin>{() => <AdminScreen />}</RequireAdmin>;
}

function GuardedAdminProductScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, "AdminProduct">) {
  return (
    <RequireAdmin>
      {() => <AdminProductScreen productId={route.params.productId} />}
    </RequireAdmin>
  );
}

function GuardedAdminProductCreateScreen() {
  return <RequireAdmin>{() => <AdminProductCreateScreen />}</RequireAdmin>;
}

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
 *
 * **While the stored session is being read back, the fourth slot is drawn empty
 * and announced as nothing.** During that instant neither list is true, and
 * either one of them would be a word that changes under the reader's eyes a
 * frame later — worse for whoever uses a screen reader, who would hear it. The
 * slot keeps its width, so the bar does not shift and «Scansiona» does not move
 * off centre; it just holds nothing until there is something true to hold.
 */
function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  // The root stack, for the one slot that pushes a card instead of switching
  // destination. `navigate` walks up to the parent navigator by itself.
  const rootNavigation = useAppNavigation();
  const { isAuthenticated, isLoading } = useSession();
  const destinations = destinationsFor(isAuthenticated, isLoading);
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
      renderItem={({ item, isSelected, style, children }) => {
        const destination = destinations.find(
          (candidate) => candidate.key === item.key,
        );

        if (destination === undefined || destination.target === "pending") {
          return (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={style}
            />
          );
        }

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: isSelected }}
            onPress={() => {
              if (destination.target === "stack") {
                rootNavigation.navigate(destination.key);
                return;
              }
              navigation.navigate(destination.key);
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
        );
      }}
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

/**
 * The five screens, registered once and for all.
 *
 * **This list does not depend on the session, and that is the point.** Adding or
 * removing a `Screen` while the application is running rebuilds the navigator's
 * state: the tree remounts, every pushed card is lost, and a reader who was on
 * the destination that just went away ends up on a route that no longer exists.
 * Signing in and signing out must cost none of that, so `MineTab` stays
 * registered even for a guest who cannot see it — `AppTabBar` decides what is
 * *drawn*, and `RequireAuth` decides what is *mounted*. Drawing and registering
 * were already two things here, because the bar is ours and arrives through
 * `tabBar`; this is what that seam was for.
 */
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
        <Stack.Screen
          name="Pets"
          component={PetsScreen}
          options={{ title: it.nav.pets }}
        />
        <Stack.Screen
          name="Admin"
          component={GuardedAdminScreen}
          options={{ title: it.nav.admin }}
        />
        <Stack.Screen
          name="AdminProductCreate"
          component={GuardedAdminProductCreateScreen}
          options={{ title: it.adminProductCreate.title }}
        />
        <Stack.Screen
          name="AdminProduct"
          component={GuardedAdminProductScreen}
          options={{ title: it.adminProduct.title }}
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
