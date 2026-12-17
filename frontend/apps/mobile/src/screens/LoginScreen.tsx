/**
 * Accesso — `useLoginForm` of business-logic, bound to two fields. The same hook
 * the web mounts.
 *
 * The wrong-credentials case is not an alert: the hook puts it on the password
 * field with the problem code as its `type`, and the whitelist of api-client says
 * so. Turning that code into a sentence is the app's job, which is what the
 * fallback below does.
 *
 * **No provider buttons and no «password dimenticata» here, and that is written
 * down rather than forgotten.** Both need the device to come back into the app
 * from somewhere else — a registered URL scheme and an in-app browser
 * (`expo-web-browser` or `expo-auth-session`) — which is a new dependency and
 * native configuration, a decision above this screen. «Profilo» says where the
 * two are done; see the report.
 */
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import { Alert, Button, TextField } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import {
  fieldMessageOf,
  useLoginForm,
  useSession,
} from "@nutrevo/business-logic";
import { it, translate } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";
import { Paragraph, Screen, ScreenHeader } from "../components/Screen";

/**
 * The message of a field error: the schema's words, or the code turned into one.
 *
 * **Quale delle due fonti vince** lo decide `fieldMessageOf` di business-logic,
 * condivisa con l'app gemella; qui resta la sola traduzione del codice.
 */
function fieldMessage(
  error: { message?: string | undefined; type?: string | number } | undefined,
): string | undefined {
  const source = fieldMessageOf(error);
  if (source === undefined) {
    return undefined;
  }
  return source.kind === "validation"
    ? translate.validation(source.key, source.params)
    : translate.problemCode(source.code);
}

export function LoginScreen() {
  const navigation = useAppNavigation();
  const { isAuthenticated } = useSession();
  const { control, onSubmit, isSubmitting } = useLoginForm();

  // Signed in: there is nothing left to do on this screen.
  useEffect(() => {
    if (isAuthenticated && navigation.canGoBack()) {
      navigation.goBack();
    }
  }, [isAuthenticated, navigation]);

  return (
    <Screen>
      <ScreenHeader title={it.login.title} description={it.login.description} />

      {isAuthenticated ? (
        <Alert tone="info" title={it.login.alreadySignedIn} />
      ) : (
        <View style={styles.form}>
          <Controller
            control={control}
            name="email"
            render={({ field, fieldState }) => {
              const message = fieldMessage(fieldState.error);
              return (
                <TextField
                  label={it.login.emailLabel}
                  type="email"
                  autoComplete="email"
                  value={field.value}
                  onChange={field.onChange}
                  isRequired
                  isInvalid={fieldState.invalid}
                  {...(message === undefined ? {} : { errorMessage: message })}
                />
              );
            }}
          />

          <Controller
            control={control}
            name="password"
            render={({ field, fieldState }) => {
              const message = fieldMessage(fieldState.error);
              return (
                <TextField
                  label={it.login.passwordLabel}
                  type="password"
                  autoComplete="current-password"
                  value={field.value}
                  onChange={field.onChange}
                  isRequired
                  isInvalid={fieldState.invalid}
                  {...(message === undefined ? {} : { errorMessage: message })}
                />
              );
            }}
          />

          <Button
            variant="primary"
            isPending={isSubmitting}
            onPress={() => {
              void onSubmit();
            }}
          >
            {it.login.submit}
          </Button>

          <Paragraph tone="muted">{it.auth.noAccount}</Paragraph>
          <Button
            variant="ghost"
            onPress={() => {
              navigation.navigate("Register");
            }}
          >
            {it.nav.register}
          </Button>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
