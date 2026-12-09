export type OnboardingStep =
  | "consent"
  | "capture"
  | "additional-data"
  | "login";

export type VerificationStatus =
  | "pending"
  | "approved"
  | "temporary-error"
  | "manual-review";

export interface OnboardingSession {
  readonly fullName: string | null;
  // Los muestra la pantalla de consentimiento; Core puede no enviarlos todavía.
  readonly organizationName: string | null;
  readonly employeeNumber: string | null;
  readonly nextStep: OnboardingStep;
  readonly verificationStatus: VerificationStatus;
}
