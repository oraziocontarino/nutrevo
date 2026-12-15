/**
 * Select — a closed list of options in a popover.
 *
 * Behaviour (keyboard, typeahead, popover, aria) from RAC's `Select`. The
 * keys are strings; the chevron is a drawing, not text.
 */
import {
  Button,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
} from "react-aria-components";
import { FormField } from "./FormField";
import "./Select.css";

export type SelectItem = {
  readonly id: string;
  readonly label: string;
  readonly isDisabled?: boolean;
};

export type SelectProps = {
  readonly label: string;
  readonly items: readonly SelectItem[];
  readonly selectedKey?: string | null;
  readonly onSelectionChange?: (key: string | null) => void;
  readonly placeholder?: string;
  readonly description?: string;
  readonly errorMessage?: string;
  readonly isRequired?: boolean;
  readonly isDisabled?: boolean;
  readonly isInvalid?: boolean;
};

export function Select({
  label,
  items,
  description,
  errorMessage,
  onSelectionChange,
  ...field
}: SelectProps) {
  return (
    <AriaSelect
      {...field}
      className="nv-Select"
      {...(onSelectionChange === undefined
        ? {}
        : {
            onSelectionChange: (key) =>
              onSelectionChange(key === null ? null : String(key)),
          })}
    >
      <FormField
        label={label}
        {...(description === undefined ? {} : { description })}
        {...(errorMessage === undefined ? {} : { errorMessage })}
      >
        <Button className="nv-Select-trigger">
          <SelectValue className="nv-Select-value" />
          <svg
            className="nv-Select-chevron"
            viewBox="0 0 16 16"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M4 6l4 4 4-4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </Button>
      </FormField>
      <Popover className="nv-Select-popover">
        <ListBox className="nv-Select-list">
          {items.map((item) => (
            <ListBoxItem
              key={item.id}
              id={item.id}
              textValue={item.label}
              className="nv-Select-item"
              {...(item.isDisabled === undefined
                ? {}
                : { isDisabled: item.isDisabled })}
            >
              {item.label}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}
