import "server-only";

import { redirect } from "next/navigation";
import type { OnboardingState } from "../../application/dto/onboarding-state";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { createReadOnboardingStateUseCase } from "../../composition.server";
import type {
  OnboardingSession,
  OnboardingStep,
} from "../../domain/onboarding-session";
import { destinationFor, UNAVAILABLE_PATH } from "./onboarding-destination";

async function readState(): Promise<OnboardingState | null> {
  try {
    return await createReadOnboardingStateUseCase().execute();
  } catch (error) {
    if (error instanceof OnboardingRepositoryError) {
      console.error(`[onboarding] ${error.name}: ${error.message}`);

      return null;
    }

    throw error;
  }
}

// Para /onboarding: decide a qué pantalla va el empleado según lo que dice Core.
export async function resolveOnboardingDestination(): Promise<string> {
  const state = await readState();

  return state === null ? UNAVAILABLE_PATH : destinationFor(state);
}

// Cada pantalla verifica por sí misma que el empleado esté en el paso correcto:
// quien escriba a mano la URL de otro paso es redirigido al que le toca.
export async function requireOnboardingStep(
  step: OnboardingStep,
): Promise<OnboardingSession> {
  const state = await readState();

  if (state === null) redirect(UNAVAILABLE_PATH);

  if (state.kind !== "valid" || state.session.nextStep !== step) {
    redirect(destinationFor(state));
  }

  return state.session;
}
