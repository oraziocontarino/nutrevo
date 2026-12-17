/**
 * TextField — a single-line text input with its label, description and error.
 *
 * Platform note: `type` is not an attribute here, it is a keyboard. The web
 * `"email" | "password" | "tel" | "url"` become `keyboardType`,
 * `secureTextEntry` and `autoCapitalize`; the prop name and its values are the
 * same on both sides.
 *
 * The control carries its own accessible name: there is no field context to
 * borrow one from, so `accessibilityLabel` is the label and
 * `accessibilityHint` the description.
 */
import {
  TextInput,
  type KeyboardTypeOptions,
  type TextInputProps,
} from "react-native";
import { toAutoComplete } from "./autoComplete";
import { fieldStyles } from "./fieldStyles";
import { FormField } from "./FormField";
import { useTheme } from "./themeContext";

/**
 * `date` and `month` are pickers on the web; here they are a numeric keyboard, and the
 * person types `YYYY-MM-DD` or `YYYY-MM` — the placeholder says so.
 */
export type TextFieldType =
  "text" | "email" | "password" | "tel" | "url" | "date" | "month";

export type TextFieldProps = {
  readonly label: string;
  readonly value?: string;
  readonly defaultValue?: string;
  readonly onChange?: (value: string) => void;
  readonly type?: TextFieldType;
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

const KEYBOARDS: Readonly<Record<TextFieldType, KeyboardTypeOptions>> = {
  text: "default",
  email: "email-address",
  password: "default",
  tel: "phone-pad",
  url: "url",
  date: "numbers-and-punctuation",
  month: "numbers-and-punctuation",
};

export function TextField({
  label,
  value,
  defaultValue,
  onChange,
  type = "text",
  placeholder,
  description,
  errorMessage,
  isRequired = false,
  isDisabled = false,
  isInvalid = false,
  requiredMarker,
  autoComplete,
}: TextFieldProps) {
  const theme = useTheme();
  const completion = toAutoComplete(autoComplete);

  const extra: TextInputProps = {
    ...(value === undefined ? {} : { value }),
    ...(defaultValue === undefined ? {} : { defaultValue }),
    ...(onChange === undefined ? {} : { onChangeText: onChange }),
    ...(placeholder === undefined ? {} : { placeholder }),
    ...(description === undefined ? {} : { accessibilityHint: description }),
    ...(completion === undefined ? {} : { autoComplete: completion }),
  };

  return (
    <FormField
      label={label}
      {...(description === undefined ? {} : { description })}
      {...(isInvalid && errorMessage !== undefined ? { errorMessage } : {})}
      {...(requiredMarker === undefined ? {} : { requiredMarker })}
    >
      <TextInput
        {...extra}
        accessibilityLabel={label}
        accessibilityState={{ disabled: isDisabled }}
        aria-invalid={isInvalid}
        aria-required={isRequired}
        editable={!isDisabled}
        keyboardType={KEYBOARDS[type]}
        secureTextEntry={type === "password"}
        autoCapitalize={type === "text" ? "sentences" : "none"}
        placeholderTextColor={theme.colors.textMuted}
        style={[
          fieldStyles.control,
          {
            backgroundColor: theme.colors.surfaceRaised,
            borderWidth: theme.borderWidths.hairline,
            borderColor: isInvalid
              ? theme.colors.danger
              : theme.colors.borderStrong,
            color: theme.colors.text,
            opacity: isDisabled ? 0.5 : 1,
          },
        ]}
      />
    </FormField>
  );
}
