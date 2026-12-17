/**
 * Password dimenticata — un campo solo, e una conferma che non dice niente.
 *
 * **La conferma è la stessa per un indirizzo noto e per uno sconosciuto.** Il
 * server risponde `202` in ogni caso apposta: se questa schermata dicesse
 * «indirizzo non trovato» butterebbe via quella cautela e diventerebbe il modo più
 * comodo per chiedere «questa persona è iscritta qui?» — che non è affare di chi
 * guarda. `isSent` perciò non vuol dire «l'indirizzo esiste», vuol dire «la
 * richiesta è stata presa».
 */
import { Link } from "react-router-dom";
import { Controller } from "react-hook-form";
import { Alert, Button, TextField } from "@nutrevo/design-system/web";
import { fieldMessageOf, useForgotPasswordForm } from "@nutrevo/business-logic";
import { it, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";

export function ForgotPasswordScreen() {
  const { control, onSubmit, isSubmitting, isSent } = useForgotPasswordForm();

  if (isSent) {
    return (
      <>
        <ScreenHeader title={it.forgotPassword.title} />
        {/* `Alert` porta `role="status"`: l'esito è annunciato, non solo scritto. */}
        <Alert
          tone="success"
          title={it.forgotPassword.sentTitle}
          description={it.forgotPassword.sentDescription}
        />
        <p className="nvw-Screen-text">
          <Link to={paths.login}>{it.forgotPassword.backToLogin}</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <ScreenHeader
        title={it.forgotPassword.title}
        description={it.forgotPassword.description}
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
            return (
              <TextField
                label={it.forgotPassword.emailLabel}
                type="email"
                autoComplete="email"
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
            {it.forgotPassword.submit}
          </Button>
        </div>
      </form>

      <p className="nvw-Screen-text">
        <Link to={paths.login}>{it.forgotPassword.backToLogin}</Link>
      </p>
    </>
  );
}
