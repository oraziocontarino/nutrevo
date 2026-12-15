/**
 * Tag — a removable chip (a dietary preference, a filter).
 *
 * RAC's `Tag` must live in a `TagGroup`; a lone chip is a group of one, named
 * by its own label. The remove button's accessible name is `removeLabel`.
 */
import {
  Button,
  Tag as AriaTag,
  TagGroup,
  TagList,
} from "react-aria-components";
import "./Tag.css";

export type TagProps = {
  readonly label: string;
  /** Omit it and the chip cannot be removed. */
  readonly onRemove?: () => void;
  /** The accessible name of the remove button, e.g. "Rimuovi vegano". */
  readonly removeLabel?: string;
  readonly isDisabled?: boolean;
};

const TAG_ID = "tag";

export function Tag({ label, onRemove, removeLabel, isDisabled }: TagProps) {
  return (
    <TagGroup
      aria-label={label}
      className="nv-Tag-group"
      {...(onRemove === undefined ? {} : { onRemove: () => onRemove() })}
      {...(isDisabled === true ? { disabledKeys: [TAG_ID] } : {})}
    >
      <TagList className="nv-Tag-list">
        <AriaTag id={TAG_ID} textValue={label} className="nv-Tag">
          {({ allowsRemoving }) => (
            <>
              <span className="nv-Tag-label">{label}</span>
              {allowsRemoving ? (
                <Button
                  slot="remove"
                  className="nv-Tag-remove"
                  {...(removeLabel === undefined
                    ? {}
                    : { "aria-label": removeLabel })}
                >
                  <svg
                    className="nv-Tag-removeIcon"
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
              ) : null}
            </>
          )}
        </AriaTag>
      </TagList>
    </TagGroup>
  );
}
