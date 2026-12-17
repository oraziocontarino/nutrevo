/**
 * Cambia la password — o impostane una, che non è la stessa cosa.
 *
 * `requiresCurrentPassword` è `false` per chi è entrato solo con un fornitore:
 * una password da dimostrare non ce l'ha, e chiedergliela sarebbe chiedere una
 * cosa che non esiste. Allora il campo non c'è, e il titolo e il bottone dicono
 * «imposta» invece di «cambia».
 *
 * Il `422 wrong_password` è in whitelist e lo mostra questo form, sotto il campo
 * della password attuale: è l'unico campo che si può correggere.
 *
 * A operazione riuscita si dice anche che **le altre sessioni sono state chiuse**:
 * il backend le revoca apposta, e chi non lo sa si spaventa quando il tablet gli
 * chiede di rientrare.
 */
import { Link } from "react-router-dom";
import { Controller } from "react-hook-form";
import { Alert, Button, TextField } from "@nutrevo/design-system/web";
import { fieldMessageOf, useChangePasswordForm } from "@nutrevo/business-logic";
import { it, translate } from "../i18n/it";
import { paths } from "../app/paths";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";

export function ChangePasswordScreen() {
  const { control, onSubmit, isSubmitting, isDone, requiresCurrentPassword } =
    useChangePasswordForm();

  return (
    <>
      <ScreenHeader
        title={
          requiresCurrentPassword
            ? it.changePassword.title
            : it.changePassword.setTitle
        }
        description={
          requiresCurrentPassword
            ? it.changePassword.description
            : it.changePassword.setDescription
        }
      />

      {isDone ? (
        // `Alert` porta `role="status"`: l'esito viene annunciato.
        <Alert
          tone="success"
          title={it.changePassword.doneTitle}
          description={it.changePassword.doneDescription}
        />
      ) : null}

      <form
        className="nvw-Screen-form"
        onSubmit={(event) => {
          void onSubmit(event);
        }}
      >
        {requiresCurrentPassword ? (
          <Controller
            control={control}
            name="currentPassword"
            render={({ field, fieldState }) => {
              const source = fieldMessageOf(fieldState.error);
              const message =
                source === undefined
                  ? undefined
                  : source.kind === "validation"
                    ? translate.validation(source.key, source.params)
                    : it.changePassword.wrongPassword;
              return (
                <TextField
                  label={it.changePassword.currentPasswordLabel}
                  type="password"
                  autoComplete="current-password"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  isRequired
                  isInvalid={fieldState.invalid}
                  {...(message === undefined ? {} : { errorMessage: message })}
                />
              );
            }}
          />
        ) : null}

        <Controller
          control={control}
          name="newPassword"
          render={({ field, fieldState }) => {
            const source = fieldMessageOf(fieldState.error);
            return (
              <TextField
                label={it.changePassword.newPasswordLabel}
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
            {requiresCurrentPassword
              ? it.changePassword.submit
              : it.changePassword.setTitle}
          </Button>
        </div>
      </form>

      {requiresCurrentPassword ? (
        <p className="nvw-Screen-text">
          {it.changePassword.forgotCurrent}{" "}
          <Link to={paths.forgotPassword}>{it.forgotPassword.link}</Link>
        </p>
      ) : null}
    </>
  );
}
