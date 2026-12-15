/**
 * ListBoxItem — one option of a `ListBox`.
 *
 * `textValue` is what typeahead and screen readers use when `children` is not
 * plain text. A selected item is bolder and carries a tick, not only a tint.
 */
import { type ReactNode } from "react";
import { ListBoxItem as AriaListBoxItem } from "react-aria-components";
import "./ListBoxItem.css";

export type ListBoxItemProps = {
  readonly id: string;
  readonly textValue: string;
  readonly children: ReactNode;
  readonly isDisabled?: boolean;
};

export function ListBoxItem({ children, ...item }: ListBoxItemProps) {
  return (
    <AriaListBoxItem {...item} className="nv-ListBoxItem">
      {({ isSelected }) => (
        <>
          <span className="nv-ListBoxItem-content">{children}</span>
          {isSelected ? (
            <svg
              className="nv-ListBoxItem-tick"
              viewBox="0 0 16 16"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M3.5 8.5l3 3 6-7"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </svg>
          ) : null}
        </>
      )}
    </AriaListBoxItem>
  );
}
