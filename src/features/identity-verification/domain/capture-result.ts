import type { CaptureSession } from "./capture-session";
import type { OnboardingStep } from "./onboarding-session";

export type StartCaptureResult =
  | { readonly kind: "started"; readonly session: CaptureSession }
  | { readonly kind: "not-found" }
  | { readonly kind: "expired" }
  | { readonly kind: "already-completed" };

export type FinishCaptureResult =
  | { readonly kind: "finished"; readonly nextStep: OnboardingStep }
  | { readonly kind: "not-found" }
  | { readonly kind: "expired" }
  | { readonly kind: "conflict" };
