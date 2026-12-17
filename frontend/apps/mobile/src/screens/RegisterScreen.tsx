/**
 * Registrazione — `useRegisterForm` of business-logic, the same hook the web
 * mounts, bound to three fields.
 *
 * Whoever registers is already signed in: the hook opens the session with the
 * answer, so this screen only has to step back to where the reader was. The
 * stack has kept that screen underneath, which is why `goBack` is enough here
 * and the web has to carry the destination in its router state.
 *
 * **The `409 email_taken` is the error people actually make**, and it is handled
 * here rather than by the middleware (whitelist of api-client, entry `register`):
 * it lands under the email field, where the mistake is. The two ways out the web
 * offers next to it are one and a half here — signing in, yes; asking for a new
 * password is done from the site, for the reason written in `ProfileScreen.tsx`.
 *
 * There are no provider buttons: `expo-auth-session` and a registered URL scheme
 * are a decision above this screen's pay grade. See the report.
 */
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Controller } from "react-hook-form";
import { Alert, Button, TextField } from "@nutrevo/design-system/mobile";
import { spacing } from "@nutrevo/design-system/tokens";
import {
  fieldMessageOf,
  useRegisterForm,
  useSession,
} from "@nutrevo/business-logic";
import { it, translate } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";
import { Paragraph, Screen, ScreenHeader } from "../components/Screen";

export function RegisterScreen() {
  const navigation = useAppNavigation();
  const { isAuthenticated } = useSession();
  const { control, onSubmit, isSubmitting, formState } = useRegisterForm({
    onDone: () => {
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    },
  });

  // Signed in already — here, or on another device: nothing left to do.
  useEffect(() => {
    if (isAuthenticated && navigation.canGoBack()) {
      navigation.goBack();
    }
  }, [isAuthenticated, navigation]);

  // The code of the refusal travels in `type`, with no words of its own: the
  // sentence is this app's.
  const emailTaken = formState.errors.email?.type === "email_taken";

  if (isAuthenticated) {
    return (
      <Screen>
        <ScreenHeader title={it.register.title} />
        <Alert tone="info" title={it.login.alreadySignedIn} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title={it.register.title}
        description={it.register.description}
      />

      <View style={styles.form}>
        <Controller
          control={control}
          name="email"
          render={({ field, fieldState }) => {
            const source = fieldMessageOf(fieldState.error);
            const message =
              source === undefined
                ? undefined
                : source.kind === "validation"
                  ? translate.validation(source.key, source.params)
                  : it.register.emailTaken;
            return (
              <TextField
                label={it.register.emailLabel}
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

        {emailTaken ? (
          <Button
            variant="ghost"
            onPress={() => {
              navigation.navigate("Login");
            }}
          >
            {it.register.goToLogin}
          </Button>
        ) : null}

        <Controller
          control={control}
          name="displayName"
          render={({ field, fieldState }) => {
            const source = fieldMessageOf(fieldState.error);
            return (
              <TextField
                label={it.register.displayNameLabel}
                autoComplete="nickname"
                value={field.value}
                onChange={field.onChange}
                isRequired
                isInvalid={fieldState.invalid}
                {...(source?.kind === "validation"
                  ? {
                      errorMessage: translate.validation(
                        source.key,
                        source.params,
                      ),
                    }
                  : {})}
              />
            );
          }}
        />

        <Controller
          control={control}
          name="password"
          render={({ field, fieldState }) => {
            const source = fieldMessageOf(fieldState.error);
            return (
              <TextField
                label={it.register.passwordLabel}
                type="password"
                // A password being chosen now, not one already known: without
                // the right value a password manager offers nothing and the
                // reader invents something they will forget.
                autoComplete="new-password"
                value={field.value}
                onChange={field.onChange}
                isRequired
                isInvalid={fieldState.invalid}
                {...(source?.kind === "validation"
                  ? {
                      errorMessage: translate.validation(
                        source.key,
                        source.params,
                      ),
                    }
                  : {})}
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
          {it.register.submit}
        </Button>
      </View>

      <Paragraph tone="muted">{it.register.haveAccount}</Paragraph>
      <Button
        variant="ghost"
        onPress={() => {
          navigation.navigate("Login");
        }}
      >
        {it.register.goToLogin}
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
