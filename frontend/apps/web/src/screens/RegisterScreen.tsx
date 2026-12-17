/**
 * Registrazione — `useRegisterForm`, e gli stessi bottoni dei fornitori
 * dell'accesso.
 *
 * Whoever registers is already signed in: the hook opens the session with the
 * answer, so this screen only has to take the reader where they were going.
 *
 * **The `409 email_taken` is the error people actually make**, and it is handled
 * here rather than by the middleware (whitelist of api-client, entry `register`):
 * it lands under the email field, where the mistake is, and next to it the two
 * ways out — signing in, and asking for a new password. A banner saying «questo
 * indirizzo è già in uso» would be true and useless.
 *
 * The provider buttons are `OAuthProviderButtons`, the very same component the
 * sign in screen mounts: it was the same block written twice, and two copies are
 * two behaviours as soon as somebody corrects one of them.
 */
import { useNavigate, Link, useLocation } from "react-router-dom";
import { Controller } from "react-hook-form";
import { Alert, Button, TextField } from "@nutrevo/design-system/web";
import {
  fieldMessageOf,
  useRegisterForm,
  useSession,
} from "@nutrevo/business-logic";
import { it, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { OAuthProviderButtons } from "../components/OAuthProviderButtons";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";

/** Where the reader was going before they were asked to have an account. */
function destinationOf(state: unknown): string {
  return typeof state === "object" &&
    state !== null &&
    "from" in state &&
    typeof state.from === "string"
    ? state.from
    : paths.search;
}

export function RegisterScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useSession();
  const { control, onSubmit, isSubmitting, formState } = useRegisterForm({
    onDone: () => {
      void navigate(destinationOf(location.state), { replace: true });
    },
  });

  // The code of the refusal travels in `type`, with no words of its own: the
  // sentence is this app's, and it is the one that names the two ways out.
  const emailTaken = formState.errors.email?.type === "email_taken";

  if (isAuthenticated) {
    return (
      <>
        <ScreenHeader title={it.register.title} />
        <Alert tone="info" title={it.login.alreadySignedIn} />
      </>
    );
  }

  return (
    <>
      <ScreenHeader
        title={it.register.title}
        description={it.register.description}
      />

      <form
        className="nvw-Screen-form"
        onSubmit={(event) => {
          void onSubmit(event);
        }}
      >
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
          <p className="nvw-Screen-text">
            {it.register.emailTakenHelp}{" "}
            <Link to={paths.login} state={location.state}>
              {it.register.goToLogin}
            </Link>{" "}
            · <Link to={paths.forgotPassword}>{it.forgotPassword.link}</Link>
          </p>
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
                // A password being chosen now, not one already known: without the
                // right value a password manager offers nothing and the reader
                // invents something they will forget.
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

        <div className="nvw-Screen-actions">
          <Button type="submit" variant="primary" isPending={isSubmitting}>
            {it.register.submit}
          </Button>
        </div>
      </form>

      <OAuthProviderButtons />

      <p className="nvw-Screen-text">
        {it.register.haveAccount}{" "}
        <Link to={paths.login} state={location.state}>
          {it.register.goToLogin}
        </Link>
      </p>
    </>
  );
}
