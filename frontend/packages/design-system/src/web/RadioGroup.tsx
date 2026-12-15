/**
 * RadioGroup — one choice among a few. Compose with `Radio` children.
 *
 * RAC's `RadioGroup` owns arrow-key navigation, the single tab stop and the
 * group's accessible name; `FormField` lays out label, description and error.
 */
import type { ReactNode } from "react";
import { RadioGroup as AriaRadioGroup } from "react-aria-components";
import { FormField } from "./FormField";
import "./RadioGroup.css";

export type RadioGroupProps = {
  readonly label: string;
  readonly value?: string;
  readonly onChange?: (value: string) => void;
  readonly orientation?: "vertical" | "horizontal";
  readonly description?: string;
  readonly errorMessage?: string;
  readonly isRequired?: boolean;
  readonly isDisabled?: boolean;
  /** The `Radio` elements. */
  readonly children: ReactNode;
};

export function RadioGroup({
  label,
  description,
  errorMessage,
  orientation = "vertical",
  children,
  ...field
}: RadioGroupProps) {
  return (
    <AriaRadioGroup
      {...field}
      orientation={orientation}
      className="nv-RadioGroup"
    >
      <FormField
        label={label}
        {...(description === undefined ? {} : { description })}
        {...(errorMessage === undefined ? {} : { errorMessage })}
      >
        <div className="nv-RadioGroup-options">{children}</div>
      </FormField>
    </AriaRadioGroup>
  );
}
