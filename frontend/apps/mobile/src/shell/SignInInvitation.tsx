/**
 * What a private screen shows instead of throwing the reader somewhere else.
 *
 * Pushing the sign-in card over the top makes a reader lose their place and
 * tells them nothing: they asked for their history and got a form. So the screen
 * stays where it is and says **what is behind the door** — the title is different
 * for every screen, which is why it is a prop and not a sentence written here —
 * with the two ways in next to it.
 *
 * The twin of `apps/web/src/app/SignInInvitation.tsx`. Where it goes travels in
 * nothing: the stack keeps this screen underneath, so signing in and coming back
 * lands exactly where the reader was, which is what the web has to carry in its
 * router state to achieve.
 */
import { StyleSheet, View } from "react-native";
import { Button, EmptyState } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import { it } from "../i18n/it";
import { useAppNavigation } from "./routes";

export type SignInInvitationProps = {
  /** What the reader is missing, in their own words: «Accedi per vedere…». */
  readonly title: string;
};

export function SignInInvitation({ title }: SignInInvitationProps) {
  const navigation = useAppNavigation();

  return (
    <EmptyState
      title={title}
      description={it.auth.description}
      action={
        <View style={styles.actions}>
          <Button
            variant="primary"
            onPress={() => {
              navigation.navigate("Login");
            }}
          >
            {it.nav.login}
          </Button>
          <Button
            variant="ghost"
            onPress={() => {
              navigation.navigate("Register");
            }}
          >
            {it.nav.register}
          </Button>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm, alignSelf: "stretch" },
});
