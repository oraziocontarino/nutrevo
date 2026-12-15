/**
 * SearchField — a search input with a clear button.
 *
 * RAC's `SearchField` gives Enter-to-submit, Escape-to-clear and the empty
 * state; the clear button's accessible name arrives as `clearLabel`.
 */
import {
  Button,
  Input,
  SearchField as AriaSearchField,
} from "react-aria-components";
import { FormField } from "./FormField";
import "./SearchField.css";

export type SearchFieldProps = {
  readonly label: string;
  readonly value?: string;
  readonly onChange?: (value: string) => void;
  readonly onSubmit?: (value: string) => void;
  readonly onClear?: () => void;
  readonly placeholder?: string;
  readonly description?: string;
  readonly isDisabled?: boolean;
  /** The accessible name of the clear button, e.g. "Cancella la ricerca". */
  readonly clearLabel: string;
};

export function SearchField({
  label,
  description,
  placeholder,
  clearLabel,
  ...field
}: SearchFieldProps) {
  return (
    <AriaSearchField {...field} className="nv-SearchField">
      <FormField
        label={label}
        {...(description === undefined ? {} : { description })}
      >
        <div className="nv-SearchField-control">
          <Input
            className="nv-SearchField-input"
            {...(placeholder === undefined ? {} : { placeholder })}
          />
          <Button className="nv-SearchField-clear" aria-label={clearLabel}>
            <svg
              className="nv-SearchField-clearIcon"
              viewBox="0 0 16 16"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </Button>
        </div>
      </FormField>
    </AriaSearchField>
  );
}
