/**
 * The evaluation in force for a product, and the explanation that goes with it.
 *
 * The explanation costs no request: it is `useScoreExplanation` reading the very same
 * answer, which is the whole point of a `CriterionScore` carrying its own scale.
 */
import { useGetProductEvaluationQuery } from "@nutrevo/api-client";
import type { Evaluation } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";
import {
  useScoreExplanation,
  type ScoreExplanation,
} from "./useScoreExplanation.js";

export interface ProductEvaluation {
  evaluation: Evaluation | undefined;
  explanation: ScoreExplanation | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: QueryError | undefined;
}

export function useProductEvaluation(
  productId: string | undefined,
): ProductEvaluation {
  const { data, isLoading, isFetching, error } = useGetProductEvaluationQuery(
    { productId: productId ?? "" },
    { skip: productId === undefined || productId === "" },
  );

  const explanation = useScoreExplanation(data);

  return { evaluation: data, explanation, isLoading, isFetching, error };
}
