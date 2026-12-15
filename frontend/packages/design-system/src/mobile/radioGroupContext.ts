/**
 * What a `Radio` needs to know and only its `RadioGroup` can tell it: the
 * selected value, how to change it, and whether the whole group is disabled.
 *
 * react-aria passes exactly the same three through its own context; here the
 * context is ours, because there is no react-aria on this platform.
 *
 * Internal: not exported from `index.ts`.
 */
import { createContext, useContext } from "react";

export type RadioGroupState = {
  readonly value: string | undefined;
  readonly select: (value: string) => void;
  readonly isDisabled: boolean;
};

export const RadioGroupContext = createContext<RadioGroupState | null>(null);

export const useRadioGroup = (): RadioGroupState | null =>
  useContext(RadioGroupContext);
