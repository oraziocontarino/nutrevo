/**
 * CriterionRow — one of the seven criteria, expandable.
 *
 * Icon (passed in, never drawn here), title, verbal subtitle, value with its
 * unit, level dot with its word, and the ScaleBar once expanded.
 *
 * Primitives only: no CriterionScore, no domain object. `direction` and `level`
 * are decided in contracts/src/domain and arrive already computed; the row only
 * shows them. The level is never told by colour alone — `levelLabel` sits next
 * to the dot.
 *
 * `Disclosure` exists in react-aria-components 1.23.0, so the button, the
 * `aria-expanded` and the region are the library's, not ours.
 */
import { type ReactNode } from "react";
import {
  Button,
  Disclosure,
  DisclosurePanel,
  Heading,
} from "react-aria-components";
import "./CriterionRow.css";
import { ScaleBar, type ScaleBarProps } from "./ScaleBar";
import { type Direction, type Level } from "./types";

export type CriterionRowProps = {
  /** The title of the criterion, already translated. */
  readonly label: string;
  /** The verbal sentence under the title, already translated. */
  readonly subtitle?: string;
  /** The measured value with its unit, already formatted: "819 kcal/100 g". */
  readonly valueLabel: string;
  readonly level: Level;
  /** The word of the level: "Buono". Shown, not only coloured. */
  readonly levelLabel: string;
  /** Whether more is better or more is worse. Shown as a hint on the row. */
  readonly direction: Direction;
  /** The icon node: the application chooses it, this component places it. */
  readonly icon?: ReactNode;
  /** The bar shown once expanded. Omit it and the row has nothing to expand. */
  readonly scale?: ScaleBarProps;
  readonly isExpanded?: boolean;
  readonly defaultExpanded?: boolean;
  readonly onExpandedChange?: (isExpanded: boolean) => void;
};

export function CriterionRow({
  label,
  subtitle,
  valueLabel,
  level,
  levelLabel,
  direction,
  icon,
  scale,
  isExpanded,
  defaultExpanded,
  onExpandedChange,
}: CriterionRowProps) {
  // `exactOptionalPropertyTypes` is on: an optional prop is passed, or it is not
  // passed at all. Never `isExpanded={undefined}`.
  const expansion = {
    ...(isExpanded === undefined ? {} : { isExpanded }),
    ...(defaultExpanded === undefined ? {} : { defaultExpanded }),
    ...(onExpandedChange === undefined ? {} : { onExpandedChange }),
  };

  return (
    <Disclosure
      {...expansion}
      className={`nv-CriterionRow nv-CriterionRow--${level} nv-CriterionRow--${direction}`}
      isDisabled={scale === undefined}
    >
      <Heading level={3} className="nv-CriterionRow-heading">
        <Button slot="trigger" className="nv-CriterionRow-trigger">
          {icon === undefined ? null : (
            <span className="nv-CriterionRow-icon" aria-hidden="true">
              {icon}
            </span>
          )}
          <span className="nv-CriterionRow-text">
            <span className="nv-CriterionRow-label">{label}</span>
            {subtitle === undefined ? null : (
              <span className="nv-CriterionRow-subtitle">{subtitle}</span>
            )}
          </span>
          <span className="nv-CriterionRow-value">{valueLabel}</span>
          <span className="nv-CriterionRow-level">
            <span className="nv-CriterionRow-dot" aria-hidden="true" />
            {levelLabel}
          </span>
        </Button>
      </Heading>
      <DisclosurePanel className="nv-CriterionRow-panel">
        {scale === undefined ? null : <ScaleBar {...scale} />}
      </DisclosurePanel>
    </Disclosure>
  );
}
