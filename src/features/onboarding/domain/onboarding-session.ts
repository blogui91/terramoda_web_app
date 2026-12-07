export type OnboardingStep = "capture" | "additional-data" | "login";

export type VerificationStatus =
  | "pending"
  | "approved"
  | "temporary-error"
  | "manual-review";

export interface OnboardingSession {
  readonly fullName: string | null;
  readonly nextStep: OnboardingStep;
  readonly verificationStatus: VerificationStatus;
}
