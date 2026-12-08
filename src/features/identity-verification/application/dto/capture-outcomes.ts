import type {
  FinishCaptureResult,
  StartCaptureResult,
} from "../../domain/capture-result";

export type StartCaptureOutcome =
  | StartCaptureResult
  | { readonly kind: "no-link" };

export type FinishCaptureOutcome =
  | FinishCaptureResult
  | { readonly kind: "no-link" };
