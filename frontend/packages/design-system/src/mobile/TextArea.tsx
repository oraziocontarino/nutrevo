/**
 * TextArea — a multi-line text input, same contract as `TextField` minus
 * `type`, plus `rows`.
 *
 * Platform note: React Native has no `rows`, so the number of visible lines is
 * turned into a `minHeight` from the line height of the body size. Same prop,
 * same meaning, different arithmetic.
 */
import { TextInput, type TextInputProps } from "react-native";
import { spacing, typography } from "../tokens";
import { toAutoComplete } from "./autoComplete";
import { fieldStyles } from "./fieldStyles";
import { FormField } from "./FormField";
import { useTheme } from "./themeContext";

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

const LINE = typography.size.md * typography.lineHeight.normal;

export function TextArea({
  label,
  value,
  defaultValue,
  onChange,
  placeholder,
  description,
  errorMessage,
  isRequired = false,
  isDisabled = false,
  isInvalid = false,
  requiredMarker,
  autoComplete,
  rows = 3,
}: TextAreaProps) {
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
        multiline
        numberOfLines={Math.max(1, Math.floor(rows))}
        accessibilityLabel={label}
        accessibilityState={{ disabled: isDisabled }}
        aria-invalid={isInvalid}
        aria-required={isRequired}
        editable={!isDisabled}
        placeholderTextColor={theme.colors.textMuted}
        style={[
          fieldStyles.control,
          fieldStyles.multiline,
          {
            minHeight: Math.max(1, Math.floor(rows)) * LINE + spacing.lg,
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
