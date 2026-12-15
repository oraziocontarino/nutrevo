/**
 * TextArea — a multi-line text input, same contract as `TextField` minus `type`.
 */
import {
  TextArea as AriaTextArea,
  TextField as AriaTextField,
} from "react-aria-components";
import { FormField } from "./FormField";
import "./TextArea.css";

export type TextAreaProps = {
  readonly label: string;
  readonly value?: string;
  readonly defaultValue?: string;
  readonly onChange?: (value: string) => void;
  readonly placeholder?: string;
  readonly description?: string;
  readonly errorMessage?: string;
  readonly isRequired?: boolean;
  readonly isDisabled?: boolean;
  readonly isInvalid?: boolean;
  readonly requiredMarker?: string;
  readonly autoComplete?: string;
  /** Visible lines of text. */
  readonly rows?: number;
};

export function TextArea({
  label,
  description,
  errorMessage,
  requiredMarker,
  placeholder,
  rows,
  ...field
}: TextAreaProps) {
  return (
    <AriaTextField {...field} className="nv-TextArea">
      <FormField
        label={label}
        {...(description === undefined ? {} : { description })}
        {...(errorMessage === undefined ? {} : { errorMessage })}
        {...(requiredMarker === undefined ? {} : { requiredMarker })}
      >
        <AriaTextArea
          className="nv-TextArea-input"
          {...(placeholder === undefined ? {} : { placeholder })}
          {...(rows === undefined ? {} : { rows })}
        />
      </FormField>
    </AriaTextField>
  );
}
