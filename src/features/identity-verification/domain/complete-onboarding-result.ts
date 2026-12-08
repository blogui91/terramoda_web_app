import type { OnboardingField } from "./additional-data";

export type DuplicateField = "email" | "rfc" | "curp";

export type CompleteOnboardingResult =
  | { readonly kind: "completed" }
  | {
      readonly kind: "invalid-fields";
      readonly fields: readonly OnboardingField[];
    }
  | { readonly kind: "duplicate"; readonly field: DuplicateField }
  | { readonly kind: "already-registered" }
  | { readonly kind: "capture-pending" }
  | { readonly kind: "password-rejected" }
  | { readonly kind: "not-found" }
  | { readonly kind: "expired" };
