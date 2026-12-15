/**
 * The root of the mobile application: the store of api-client, the theme, the
 * navigator, and nothing else.
 *
 * The store is built by `createNutrevoStore`, the one factory both apps use. The
 * two things it takes are the only two the platforms genuinely differ on: an
 * origin — a phone is not behind our reverse proxy, so unlike the web it cannot
 * pass `""` — and a `TokenStorage`, which here is `expo-secure-store`. Everything
 * above that line is shared code mounted twice.
 */
import { Provider } from "react-redux";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { createNutrevoStore } from "@nutrevo/api-client";
import { ThemeProvider, useTheme } from "@nutrevo/design-system/mobile";
import { Navigation } from "./src/shell/Navigation";
import { secureStoreTokenStorage } from "./src/platform/secureStoreTokenStorage";

/**
 * Where the API answers. `EXPO_PUBLIC_` is the only prefix Expo inlines into the
 * bundle; the fallback is the development host the stack serves on.
 */
const baseUrl =
  process.env["EXPO_PUBLIC_API_BASE_URL"] ?? "http://localhost:8445";

const store = createNutrevoStore({
  baseUrl,
  tokenStorage: secureStoreTokenStorage,
});

function Shell() {
  const theme = useTheme();

  return (
    <View style={[styles.shell, { backgroundColor: theme.colors.surface }]}>
      <StatusBar style={theme.name === "dark" ? "light" : "dark"} />
      <Navigation />
    </View>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </SafeAreaProvider>
    </Provider>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
});
