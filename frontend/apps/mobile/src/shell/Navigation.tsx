/**
 * The navigation of the mobile application: the bottom bar of the five
 * destinations, and the stack that pushes everything else over it.
 *
 * The five are the architecture's, in its order — **Cronologia · Alternative ·
 * Scansiona · Classifiche · Cerca** — and the web shows exactly the same five in
 * its side rail. The **administration panel does not exist here**: approving a
 * proposed change is web-only, and leaving it out is the design, not an omission.
 *
 * The theme of the navigator is built from our tokens, so the header, the bar and
 * the card background are the same colours as everything inside them; no value is
 * written twice and none is written by hand.
 *
 * The folder is `src/shell`, not `src/app` as on the web, and the difference is
 * not a whim: Expo claims `src/app` for Expo Router's file-based routing and
 * announces «Using src/app as the root directory for Expo Router» the moment it
 * sees one. We navigate explicitly, here, so the folder has another name rather
 * than a convention quietly taking it over.
 */
import { NavigationContainer, type Theme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from "@react-navigation/native-stack";
import { Button, useTheme } from "@nutrevo/design-system/mobile";
import { typography } from "@nutrevo/design-system/tokens";
import type { Theme as NutrevoTheme } from "@nutrevo/design-system/tokens";
import { it } from "../i18n/it";
import { ApiErrorBridge } from "./ApiErrorBridge";
import { navigationRef } from "./navigationRef";
import type { RootStackParamList, TabParamList } from "./routes";
import { useAppNavigation } from "./routes";
import { AlternativesScreen } from "../screens/AlternativesScreen";
import { FavoritesScreen } from "../screens/FavoritesScreen";
import { HistoryScreen } from "../screens/HistoryScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { LookupScreen } from "../screens/LookupScreen";
import { MethodScreen } from "../screens/MethodScreen";
import { MoreScreen } from "../screens/MoreScreen";
import { PreferencesScreen } from "../screens/PreferencesScreen";
import { ProductScreen } from "../screens/ProductScreen";
import { RankingScreen, RankingsScreen } from "../screens/RankingsScreen";
import { ScanScreen } from "../screens/ScanScreen";
import { SearchScreen } from "../screens/SearchScreen";

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

/** The tab has no product to be an alternative to: that is its empty state. */
function AlternativesTabScreen() {
  return <AlternativesScreen />;
}

/** The push from a product sheet, which does have one. */
function ProductAlternativesScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, "ProductAlternatives">) {
  return <AlternativesScreen productId={route.params.productId} />;
}

/** The way to everything the five places do not hold. */
function MoreButton() {
  const navigation = useAppNavigation();
  return (
    <Button
      variant="ghost"
      size="sm"
      onPress={() => {
        navigation.navigate("More");
      }}
    >
      {it.app.menu}
    </Button>
  );
}

function Tabs() {
  const theme = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.accent,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.surfaceRaised,
          borderTopColor: theme.colors.border,
        },
        tabBarLabelStyle: {
          fontFamily: typography.family.sans,
          fontSize: typography.size.xs,
        },
      }}
    >
      <Tab.Screen
        name="HistoryTab"
        component={HistoryScreen}
        options={{ title: it.nav.history }}
      />
      <Tab.Screen
        name="AlternativesTab"
        component={AlternativesTabScreen}
        options={{ title: it.nav.alternatives }}
      />
      <Tab.Screen
        name="ScanTab"
        component={ScanScreen}
        options={{ title: it.nav.scan }}
      />
      <Tab.Screen
        name="RankingsTab"
        component={RankingsScreen}
        options={{ title: it.nav.rankings }}
      />
      <Tab.Screen
        name="SearchTab"
        component={SearchScreen}
        options={{ title: it.nav.search }}
      />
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
        <Stack.Screen
          name="Tabs"
          component={Tabs}
          options={{
            title: it.app.name,
            headerRight: () => <MoreButton />,
          }}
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
          name="Favorites"
          component={FavoritesScreen}
          options={{ title: it.nav.favorites }}
        />
        <Stack.Screen
          name="Preferences"
          component={PreferencesScreen}
          options={{ title: it.nav.preferences }}
        />
        <Stack.Screen
          name="More"
          component={MoreScreen}
          options={{ title: it.more.title }}
        />
      </Stack.Navigator>

      {/* Over every screen, because an error can arrive on any of them. */}
      <ApiErrorBridge />
    </NavigationContainer>
  );
}
