/**
 * The reason a product is withdrawn.
 *
 * The pair to `useProductRetirement`: that one owns the gate and the mutation,
 * this one owns the field. The reason is **not decoration** — the backend writes
 * it into a `ProductChange`, and a withdrawal with no reason is a trace that
 * serves nobody six months later — so the floor of ten characters is enforced by
 * the contract's own `RetireProductRequestSchema`, in the resolver.
 *
 * `retirement` is handed straight through so a screen mounts one hook instead of
 * two; it is the other hook's state, untouched.
 */
import { useForm } from "react-hook-form";
import {
  RetireProductRequestSchema,
  type RetireProductRequest,
} from "@nutrevo/contracts";
import { snapshotFormState } from "../forms/formStateSnapshot.js";
import {
  useProductRetirement,
  type ProductRetirement,
  type ProductRetirementOptions,
} from "./useProductRetirement.js";
import { contractResolver } from "../forms/contractResolver.js";

export type ProductRetireFormOptions = ProductRetirementOptions;

export function useProductRetireForm(
  productId: string,
  options: ProductRetireFormOptions = {},
) {
  const retirement: ProductRetirement = useProductRetirement(
    productId,
    options,
  );

  const { control, handleSubmit, formState, reset } =
    useForm<RetireProductRequest>({
      resolver: contractResolver(RetireProductRequestSchema),
      mode: "onBlur",
      defaultValues: { reason: "" },
    });

  const onSubmit = handleSubmit((values) => {
    retirement.retire(values.reason);
  });

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    reset,
    /*
     * The gate, handed through: `ask` opens the confirmation, `cancel` closes it
     * and changes nothing. A screen never decides on its own whether to ask.
     */
    isConfirming: retirement.isConfirming,
    ask: retirement.ask,
    cancel: retirement.cancel,
    isSubmitting: retirement.isRetiring,
    isRetired: retirement.isRetired,
    change: retirement.change,
  };
}
