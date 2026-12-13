import "server-only";

import type { OnboardingState } from "../../application/dto/onboarding-state";
import { createReadOnboardingStateUseCase } from "../../composition.server";
import { errorResponse, noStoreJson, repositoryFailure } from "./responses";
import { isSameOrigin } from "./same-origin";

// BFF del polling de la pantalla de escritorio: dice en qué paso va el empleado
// (lo que reporta Core con la cookie de la liga). No devuelve datos personales.
export async function onboardingStateHandler(
  request: Request,
): Promise<Response> {
  if (!isSameOrigin(request)) return errorResponse("forbidden");

  let state: OnboardingState;

  try {
    state = await createReadOnboardingStateUseCase().execute();
  } catch (error) {
    return repositoryFailure(error);
  }

  if (state.kind === "valid") {
    return noStoreJson({
      nextStep: state.session.nextStep,
      verificationStatus: state.session.verificationStatus,
    });
  }

  return errorResponse(state.kind);
}
