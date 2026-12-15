/**
 * Card — a raised surface that groups related content.
 *
 * Not interactive: a card that acts wraps its own `Button`. Pick `as` for the
 * landmark the page needs (`article`, `section`) and leave `div` otherwise.
 */
import type { ReactNode } from "react";
import "./Card.css";
import type { Size } from "./types";

export type CardProps = {
  readonly children: ReactNode;
  readonly as?: "article" | "section" | "div";
  readonly padding?: Size;
  readonly elevation?: "none" | "sm" | "md" | "lg";
};

export function Card({
  children,
  as: Element = "div",
  padding = "md",
  elevation = "sm",
}: CardProps) {
  return (
    <Element
      className={`nv-Card nv-Card--padding-${padding} nv-Card--elevation-${elevation}`}
    >
      {children}
    </Element>
  );
}
