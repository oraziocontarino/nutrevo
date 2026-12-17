/**
 * Reimposta la password — il token arriva dalla query, non da un campo.
 *
 * Tre strade, e sono davvero tre:
 *   · senza token non si disegna il form, perché non c'è niente da inviare: si
 *     invita a chiedere un collegamento nuovo;
 *   · `failure` dice se il collegamento **non è valido** (400) o se è **scaduto**
 *     (410), e le due frasi sono diverse perché chi le legge si comporta in modo
 *     diverso: nel primo caso ha sbagliato collegamento o l'ha già usato, nel
 *     secondo ha solo aspettato troppo. Entrambe sono in whitelist: le spiega
 *     questa pagina, non il middleware;
 *   · riuscita, la sessione è già aperta — l'hook la apre — e qui resta solo da
 *     portare il lettore dove stava andando.
 */
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Controller } from "react-hook-form";
import {
  Alert,
  Button,
  EmptyState,
  TextField,
} from "@nutrevo/design-system/web";
import { fieldMessageOf, useResetPasswordForm } from "@nutrevo/business-logic";
import { it, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";

export function ResetPasswordScreen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const { control, onSubmit, isSubmitting, failure } = useResetPasswordForm(
    token,
    {
      onDone: () => {
        void navigate(paths.search, { replace: true });
      },
    },
  );

  if (token === "") {
    return (
      <>
        <ScreenHeader title={it.resetPassword.title} />
        <EmptyState
          title={it.resetPassword.missingTokenTitle}
          description={it.resetPassword.missingTokenDescription}
          action={
            <Button
              onPress={() => {
                void navigate(paths.forgotPassword);
              }}
            >
              {it.resetPassword.requestAnother}
            </Button>
          }
        />
      </>
    );
  }

  return (
    <>
      <ScreenHeader
        title={it.resetPassword.title}
        description={it.resetPassword.description}
      />

      {failure === undefined ? null : (
        <>
          <Alert
            tone="warning"
            title={
              failure === "reset_token_expired"
                ? it.resetPassword.tokenExpiredTitle
                : it.resetPassword.tokenInvalidTitle
            }
            description={
              failure === "reset_token_expired"
                ? it.resetPassword.tokenExpiredDescription
                : it.resetPassword.tokenInvalidDescription
            }
          />
          <p className="nvw-Screen-text">
            <Link to={paths.forgotPassword}>
              {it.resetPassword.requestAnother}
            </Link>
          </p>
        </>
      )}

      <form
        className="nvw-Screen-form"
        onSubmit={(event) => {
          void onSubmit(event);
        }}
      >
        <Controller
          control={control}
          name="password"
          render={({ field, fieldState }) => {
            const source = fieldMessageOf(fieldState.error);
            return (
              <TextField
                label={it.resetPassword.passwordLabel}
                type="password"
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
            {it.resetPassword.submit}
          </Button>
        </div>
      </form>
    </>
  );
}
