import type { CompleteOnboardingInput } from "../../domain/additional-data";
import type {
  FinishCaptureResult,
  StartCaptureResult,
} from "../../domain/capture-result";
import type { CompleteOnboardingResult } from "../../domain/complete-onboarding-result";
import type { AcceptConsentResult } from "../../domain/consent-result";
import type { LinkLookupResult } from "../../domain/link-lookup-result";

export interface OnboardingRepository {
  lookupLink(linkToken: string): Promise<LinkLookupResult>;
  // Core guarda la aceptación del aviso de privacidad (idempotente).
  acceptConsent(linkToken: string): Promise<AcceptConsentResult>;
  // Canjea la liga por la sesión del SDK de Incode.
  startCapture(linkToken: string): Promise<StartCaptureResult>;
  finishCapture(linkToken: string): Promise<FinishCaptureResult>;
  complete(
    linkToken: string,
    input: CompleteOnboardingInput,
  ): Promise<CompleteOnboardingResult>;
}
