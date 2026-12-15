import "server-only";

import type { FinishCaptureOutcome } from "../../application/dto/capture-outcomes";
import { createFinishCaptureUseCase } from "../../composition.server";
import { errorResponse, noStoreJson, repositoryFailure } from "./responses";
import { isSameOrigin } from "./same-origin";

export async function finishCaptureHandler(
  request: Request,
): Promise<Response> {
  if (!isSameOrigin(request)) return errorResponse("forbidden");

  let outcome: FinishCaptureOutcome;

  try {
    outcome = await createFinishCaptureUseCase().execute();
  } catch (error) {
    return repositoryFailure(error);
  }

  if (outcome.kind === "finished") {
    return noStoreJson({ nextStep: outcome.nextStep });
  }

  return errorResponse(outcome.kind);
}
