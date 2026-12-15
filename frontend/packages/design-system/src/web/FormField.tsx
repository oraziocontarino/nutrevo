/**
 * FormField — label, description, error, required state. Every field reuses it.
 *
 * How an error binds to a control, once and for all: FormField is rendered
 * *inside* a react-aria-components field (`TextField`, `SearchField`, `Select`,
 * `Checkbox`, `RadioGroup`, `Switch`…). That field owns the context, so RAC
 * wires `aria-labelledby`, `aria-describedby` and `aria-invalid` on the control
 * by itself, puts `[data-invalid]` on the field root, and `FieldError` renders
 * only while the field is invalid. We never compute an id by hand.
 *
 *   <TextField className="nv-TextField" isInvalid={…} isRequired>
 *     <FormField label={…} description={…} errorMessage={…} requiredMarker="*">
 *       <Input className="nv-Input" />
 *     </FormField>
 *   </TextField>
 *
 * No string is written here: label, description, error and the required marker
 * all arrive as props, already translated.
 */
import { type ReactNode } from "react";
import { FieldError, Label, Text } from "react-aria-components";
import "./FormField.css";

export type FormFieldProps = {
  readonly label: string;
  /** Helper text, rendered before the control is used. */
  readonly description?: string;
  /** Shown only while the surrounding RAC field is invalid. */
  readonly errorMessage?: string;
  /** The marker next to a required label, e.g. "*". Omit it and none is drawn. */
  readonly requiredMarker?: string;
  /** The accessible wording of the marker, e.g. "obbligatorio". */
  readonly requiredMarkerLabel?: string;
  /** The control itself: an `Input`, a `TextArea`, a `ListBox`… */
  readonly children: ReactNode;
};

export function FormField({
  label,
  description,
  errorMessage,
  requiredMarker,
  requiredMarkerLabel,
  children,
}: FormFieldProps) {
  return (
    <div className="nv-FormField">
      <Label className="nv-FormField-label">
        {label}
        {requiredMarker === undefined ? null : (
          <span
            className="nv-FormField-required"
            aria-label={requiredMarkerLabel}
          >
            {requiredMarker}
          </span>
        )}
      </Label>
      {children}
      {description === undefined ? null : (
        <Text slot="description" className="nv-FormField-description">
          {description}
        </Text>
      )}
      <FieldError className="nv-FormField-error">{errorMessage}</FieldError>
    </div>
  );
}
