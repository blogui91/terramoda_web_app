import type { z } from "zod";
import type {
  OnboardingSession,
  OnboardingStep,
  VerificationStatus,
} from "../../domain/onboarding-session";
import type { sessionBodySchema } from "./terramoda-core.schemas";

type SessionBody = z.infer<typeof sessionBodySchema>;

const stepByCoreStep: Record<SessionBody["next_step"], OnboardingStep> = {
  capture: "capture",
  provide_missing_data: "additional-data",
  login: "login",
};

const verificationByCoreStatus: Record<
  SessionBody["verification_status"],
  VerificationStatus
> = {
  pending: "pending",
  approved: "approved",
  temporary_error: "temporary-error",
  manual_review: "manual-review",
};

export function toOnboardingSession(body: SessionBody): OnboardingSession {
  return {
    fullName: body.employee?.full_name ?? null,
    nextStep: stepByCoreStep[body.next_step],
    verificationStatus: verificationByCoreStatus[body.verification_status],
  };
}
