/**
 * The navigator, reachable from outside a screen.
 *
 * `ApiErrorBridge` sits beside the navigator rather than inside it — a notice has
 * to survive whichever screen is on top — so it cannot use `useNavigation()`.
 * This reference is the supported way round that, and the only place in the app
 * that uses it: everywhere else `useAppNavigation()` is right.
 */
import { createNavigationContainerRef } from "@react-navigation/native";
import type { RootStackParamList } from "./routes";

export const navigationRef = createNavigationContainerRef<RootStackParamList>();
