import type { OnboardingSession } from "./onboarding-session";

export type LinkLookupResult =
  | { readonly kind: "valid"; readonly session: OnboardingSession }
  | { readonly kind: "not-found" }
  | { readonly kind: "expired" };
