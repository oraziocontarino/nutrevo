/**
 * TextField — a single-line text input with its label, description and error.
 *
 * Behaviour from RAC's `TextField` (label/description/error wiring, invalid
 * state); `FormField` is rendered inside it, as its doc comment prescribes.
 * Every string, the required marker included, arrives translated.
 */
import { Input, TextField as AriaTextField } from "react-aria-components";
import { FormField } from "./FormField";
import "./TextField.css";

export type TextFieldProps = {
  readonly label: string;
  readonly value?: string;
  readonly defaultValue?: string;
  readonly onChange?: (value: string) => void;
  /**
   * `date` and `month` are the browser's own pickers: they hand back `YYYY-MM-DD` and
   * `YYYY-MM`, which is what the contracts store, and they are accessible for free.
   */
  readonly type?:
    | "text"
    | "email"
    | "password"
    | "tel"
    | "url"
    | "date"
    | "month";
  readonly placeholder?: string;
  /** Helper text under the control. */
  readonly description?: string;
  /** Shown only while the field is invalid. */
  readonly errorMessage?: string;
  readonly isRequired?: boolean;
  readonly isDisabled?: boolean;
  readonly isInvalid?: boolean;
  /** The marker next to a required label, e.g. "*". */
  readonly requiredMarker?: string;
  readonly autoComplete?: string;
};

export function TextField({
  label,
  description,
  errorMessage,
  requiredMarker,
  placeholder,
  type = "text",
  ...field
}: TextFieldProps) {
  return (
    <AriaTextField {...field} type={type} className="nv-TextField">
      <FormField
        label={label}
        {...(description === undefined ? {} : { description })}
        {...(errorMessage === undefined ? {} : { errorMessage })}
        {...(requiredMarker === undefined ? {} : { requiredMarker })}
      >
        <Input
          className="nv-TextField-input"
          {...(placeholder === undefined ? {} : { placeholder })}
        />
      </FormField>
    </AriaTextField>
  );
}
