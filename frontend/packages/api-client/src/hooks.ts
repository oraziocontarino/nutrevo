/**
 * The typed way into the store. A component uses these, never the bare `useDispatch`
 * and `useSelector` of react-redux, which know nothing about the shape of the state.
 */
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "./store.js";

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
