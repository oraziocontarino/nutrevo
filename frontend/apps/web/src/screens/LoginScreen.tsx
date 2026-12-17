/**
 * Accesso — `useLoginForm` of business-logic, bound to two fields, and the
 * providers underneath it.
 *
 * The wrong-credentials case is not an alert: the hook puts it on the password
 * field with the problem code as its `type`, and the whitelist of api-client says
 * so. Turning that code into a sentence is the app's job, which is what the
 * fallback below does.
 *
 * The provider buttons are `OAuthProviderButtons`, shared with the sign up screen:
 * the whole rule about an empty list — no buttons and no separator — lives there,
 * once, and the two screens cannot drift apart on it.
 */
import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Controller } from "react-hook-form";
import { Alert, Button, TextField } from "@nutrevo/design-system/web";
import {
  fieldMessageOf,
  useLoginForm,
  useSession,
} from "@nutrevo/business-logic";
import { it, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { OAuthProviderButtons } from "../components/OAuthProviderButtons";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";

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
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useSession();
  const { control, onSubmit, isSubmitting } = useLoginForm();

  // Signed in — here, or in another tab: there is nothing left to do on this page.
  useEffect(() => {
    if (isAuthenticated) {
      const from =
        typeof location.state === "object" &&
        location.state !== null &&
        "from" in location.state &&
        typeof location.state.from === "string"
          ? location.state.from
          : paths.search;
      void navigate(from, { replace: true });
    }
  }, [isAuthenticated, location.state, navigate]);

  return (
    <>
      <ScreenHeader title={it.login.title} description={it.login.description} />

      {isAuthenticated ? (
        <Alert tone="info" title={it.login.alreadySignedIn} />
      ) : (
        <>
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
                    {...(message === undefined
                      ? {}
                      : { errorMessage: message })}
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
                    {...(message === undefined
                      ? {}
                      : { errorMessage: message })}
                  />
                );
              }}
            />

            <div className="nvw-Screen-actions">
              <Button type="submit" variant="primary" isPending={isSubmitting}>
                {it.login.submit}
              </Button>
            </div>
          </form>

          <OAuthProviderButtons />

          <p className="nvw-Screen-text">
            {it.auth.noAccount}{" "}
            <Link to={paths.register} state={location.state}>
              {it.nav.register}
            </Link>
          </p>
          <p className="nvw-Screen-text">
            <Link to={paths.forgotPassword}>{it.forgotPassword.link}</Link>
          </p>
        </>
      )}
    </>
  );
}
