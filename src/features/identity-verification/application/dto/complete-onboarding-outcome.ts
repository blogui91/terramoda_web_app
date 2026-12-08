import type { CompleteOnboardingResult } from "../../domain/complete-onboarding-result";

export type CompleteOnboardingOutcome =
  | CompleteOnboardingResult
  | { readonly kind: "no-link" };
