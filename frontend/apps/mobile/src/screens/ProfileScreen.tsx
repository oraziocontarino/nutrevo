/**
 * «Profilo» — the account, and everything about the way the app is read.
 *
 * Dietary preferences, the method, the theme and the session used to be an
 * «Altro» page hanging off the header. They are not destinations one visits
 * daily: gathered into a real place they free the bar for the five that are,
 * and they are where somebody would look for them.
 *
 * **The administration panel is not here**, on purpose and not by omission:
 * approving a proposed change is web-only, and an entry that led nowhere would
 * be worse than its absence. An administrator signed in on the phone sees
 * exactly what everybody else sees.
 *
 * **Two more things are deliberately not here, and they are written down rather
 * than hidden.** Resetting a password and signing in with Google or Apple both
 * need the device to come *back* into the app from somewhere else: a deep link
 * with a registered URL scheme and an in-app browser (`expo-web-browser` or
 * `expo-auth-session`), which is a new dependency and native configuration —
 * a decision that is not this screen's to take. So the two entries exist and say
 * where the thing is done, because somebody looking for them has to find an
 * answer and not a blank. See the report.
 *
 * Signed out, the invitation comes first and the private entries are simply not
 * drawn: a link that answers «accedi prima» is a trap, not a feature.
 */
import { StyleSheet, View } from "react-native";
import {
  Button,
  Divider,
  Switch,
  useTheme,
} from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { useLogout, useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";
import { SignInInvitation } from "../shell/SignInInvitation";
import { useAppTheme } from "../shell/ThemeProvider";
import {
  DefinitionRow,
  Paragraph,
  Screen,
  ScreenHeader,
  Section,
} from "../components/Screen";

export function ProfileScreen() {
  const navigation = useAppNavigation();
  const { isAuthenticated, user } = useSession();
  const { logout, isPending } = useLogout();
  const { chooseTheme } = useAppTheme();
  // The *effective* theme, not the chosen one: with nothing chosen the system
  // decides, and a switch showing «chiaro» on a dark screen is simply wrong.
  const theme = useTheme();

  return (
    <Screen>
      <ScreenHeader
        title={it.profile.title}
        description={it.profile.description}
      />

      {isAuthenticated ? (
        user === null ? null : (
          <Paragraph>{`${it.profile.signedInAs} ${user.displayName}`}</Paragraph>
        )
      ) : (
        <SignInInvitation title={it.auth.profileTitle} />
      )}

      <Section title={it.profile.sectionAccount}>
        {isAuthenticated ? (
          <Button
            variant="secondary"
            onPress={() => {
              navigation.navigate("Preferences");
            }}
          >
            {it.nav.preferences}
          </Button>
        ) : null}

        {/*
         * Not buttons: there is nothing to press. They are the two lines that
         * tell whoever is looking where the thing is done, and a disabled
         * button would say the same while looking broken.
         */}
        <DefinitionRow
          label={it.profile.passwordOnWebsite}
          value={it.profile.onWebsite}
        />
        <DefinitionRow
          label={it.profile.providersOnWebsite}
          value={it.profile.onWebsite}
        />
        <Paragraph tone="muted">{it.profile.onWebsiteDescription}</Paragraph>
      </Section>

      <Divider />

      <Section title={it.profile.sectionApp}>
        <Button
          variant="ghost"
          onPress={() => {
            navigation.navigate("Method");
          }}
        >
          {it.nav.method}
        </Button>

        <View style={styles.settings}>
          <Switch
            label={it.app.themeToggle}
            isSelected={theme.name === "dark"}
            onChange={(isDark) => {
              chooseTheme(isDark ? "dark" : "light");
            }}
          />
          {isAuthenticated ? (
            <Button
              variant="secondary"
              isPending={isPending}
              onPress={() => {
                void logout();
              }}
            >
              {it.nav.logout}
            </Button>
          ) : null}
        </View>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  settings: { gap: spacing.md },
});
