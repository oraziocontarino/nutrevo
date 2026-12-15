/**
 * Altro — what the web keeps at the foot of its side rail.
 *
 * The bottom bar has five places and the architecture says which five, so
 * favourites, preferences, the method page and the session live one tap away
 * instead of taking a sixth. The administration panel is **not** here: it is
 * web-only.
 */
import { StyleSheet, View } from "react-native";
import { Button } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useLogout, useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";
import { Paragraph, Screen, ScreenHeader, Section } from "../components/Screen";

export function MoreScreen() {
  const navigation = useAppNavigation();
  const { isAuthenticated, user } = useSession();
  const { logout, isPending } = useLogout();

  return (
    <Screen>
      <ScreenHeader title={it.more.title} />

      <Section title={it.more.accountTitle}>
        {isAuthenticated ? (
          <>
            {user === null ? null : (
              <Paragraph>{`${it.more.signedInAs} ${user.displayName}`}</Paragraph>
            )}
            <View style={styles.actions}>
              <Button
                variant="secondary"
                onPress={() => {
                  navigation.navigate("Favorites");
                }}
              >
                {it.nav.favorites}
              </Button>
              <Button
                variant="secondary"
                onPress={() => {
                  navigation.navigate("Preferences");
                }}
              >
                {it.nav.preferences}
              </Button>
              <Button
                variant="secondary"
                isPending={isPending}
                onPress={() => {
                  void logout();
                }}
              >
                {it.nav.logout}
              </Button>
            </View>
          </>
        ) : (
          <>
            <Paragraph>{it.more.signedOut}</Paragraph>
            <Paragraph tone="muted">{it.more.signedOutDescription}</Paragraph>
            <Button
              variant="primary"
              onPress={() => {
                navigation.navigate("Login");
              }}
            >
              {it.nav.login}
            </Button>
          </>
        )}
      </Section>

      <Section title={it.more.settingsTitle}>
        <Button
          variant="ghost"
          onPress={() => {
            navigation.navigate("Method");
          }}
        >
          {it.nav.method}
        </Button>
        <Button
          variant="ghost"
          onPress={() => {
            navigation.navigate("Lookup");
          }}
        >
          {it.nav.lookup}
        </Button>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
});
