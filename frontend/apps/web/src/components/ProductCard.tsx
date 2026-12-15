/**
 * One product in a list — favourites, history, alternatives.
 *
 * Mounting only: the caller has already turned its domain object into strings and
 * numbers, exactly as it would for the design system. The title is the link, so
 * every card carries a role and an accessible name of its own.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge, Card, ScoreGauge } from "@nutrevo/design-system/web";
import type { Grade } from "@nutrevo/design-system/web";
import "./ProductCard.css";

export type ProductCardProps = {
  readonly to: string;
  readonly title: string;
  readonly score: number;
  readonly grade: Grade;
  readonly bandLabel: string;
  readonly scoreAccessibleLabel: string;
  /** Category, species, life stage: short words, already translated. */
  readonly tags: readonly string[];
  /** Why this one is here: the reason of an alternative, the source of a history line. */
  readonly noteLabel?: string;
  readonly meta?: string;
  readonly action?: ReactNode;
};

export function ProductCard({
  to,
  title,
  score,
  grade,
  bandLabel,
  scoreAccessibleLabel,
  tags,
  noteLabel,
  meta,
  action,
}: ProductCardProps) {
  return (
    <Card as="article" padding="md" elevation="sm">
      <div className="nvw-ProductCard">
        <ScoreGauge
          score={score}
          grade={grade}
          bandLabel={bandLabel}
          accessibleLabel={scoreAccessibleLabel}
          size="sm"
        />
        <div className="nvw-ProductCard-body">
          <Link className="nvw-ProductCard-title" to={to}>
            {title}
          </Link>
          <div className="nvw-ProductCard-tags">
            {tags.map((tag) => (
              <Badge key={tag} label={tag} size="sm" />
            ))}
            {noteLabel === undefined ? null : (
              <Badge label={noteLabel} tone="accent" size="sm" />
            )}
          </div>
          {meta === undefined ? null : (
            <p className="nvw-ProductCard-meta">{meta}</p>
          )}
        </div>
        {action === undefined ? null : (
          <div className="nvw-ProductCard-action">{action}</div>
        )}
      </div>
    </Card>
  );
}

/** The list wrapper every screen uses, so the spacing is decided once. */
export function ProductCardList({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <ul className="nvw-ProductCardList" aria-label={label}>
      {children}
    </ul>
  );
}

export function ProductCardListItem({
  children,
}: {
  readonly children: ReactNode;
}) {
  return <li className="nvw-ProductCardList-item">{children}</li>;
}

/**
 * A product the catalogue knows but that we have no evaluation for here: a search
 * result. No gauge, because inventing a score would be worse than not showing one.
 */
export function ProductLinkRow({
  to,
  title,
  tags,
}: {
  readonly to: string;
  readonly title: string;
  readonly tags: readonly string[];
}) {
  return (
    <Card as="article" padding="md" elevation="sm">
      <div className="nvw-ProductCard-body">
        <Link className="nvw-ProductCard-title" to={to}>
          {title}
        </Link>
        <div className="nvw-ProductCard-tags">
          {tags.map((tag) => (
            <Badge key={tag} label={tag} size="sm" />
          ))}
        </div>
      </div>
    </Card>
  );
}

/** The screen title and the line under it: the same shape on every page. */
export function ScreenHeader({
  title,
  description,
}: {
  readonly title: string;
  readonly description?: string;
}) {
  return (
    <header className="nvw-ScreenHeader">
      <h1 className="nvw-ScreenHeader-title">{title}</h1>
      {description === undefined ? null : (
        <p className="nvw-ScreenHeader-description">{description}</p>
      )}
    </header>
  );
}

/** A back link, always with a word: never an arrow on its own. */
export function BackLink({
  to,
  label,
}: {
  readonly to: string;
  readonly label: string;
}) {
  return (
    <Link className="nvw-BackLink" to={to}>
      {label}
    </Link>
  );
}
