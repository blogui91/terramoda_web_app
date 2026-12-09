import type { OnboardingState } from "../../application/dto/onboarding-state";
import type { OnboardingStep } from "../../domain/onboarding-session";

export const ONBOARDING_PATH = "/onboarding";
export const CONSENT_PATH = "/onboarding/consent";
export const CAPTURE_PATH = "/onboarding/capture";
export const DATA_PATH = "/onboarding/data";
export const INVALID_LINK_PATH = "/onboarding/invalid-link";
export const EXPIRED_LINK_PATH = "/onboarding/expired-link";
export const UNAVAILABLE_PATH = "/onboarding/unavailable";
export const LOGIN_AFTER_ONBOARDING_PATH = "/login?notice=onboarding-completed";

const PATH_BY_STEP: Record<OnboardingStep, string> = {
  consent: CONSENT_PATH,
  capture: CAPTURE_PATH,
  "additional-data": DATA_PATH,
  login: LOGIN_AFTER_ONBOARDING_PATH,
};

// Destinos fijos: nada de lo que venga del navegador decide a dónde se redirige.
export function destinationFor(state: OnboardingState): string {
  switch (state.kind) {
    case "valid":
      return PATH_BY_STEP[state.session.nextStep];
    case "expired":
      return EXPIRED_LINK_PATH;
    case "not-found":
    case "no-link":
      return INVALID_LINK_PATH;
  }
}
