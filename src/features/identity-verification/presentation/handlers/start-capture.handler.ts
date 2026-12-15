import "server-only";

import type { StartCaptureOutcome } from "../../application/dto/capture-outcomes";
import { createStartCaptureUseCase } from "../../composition.server";
import { getSessionTokenOverride } from "../../infrastructure/capture/capture-provider.config";
import { errorResponse, noStoreJson, repositoryFailure } from "./responses";
import { isSameOrigin } from "./same-origin";

// BFF de la captura: el navegador pide la sesión del SDK y esta ruta la obtiene de
// Core usando la cookie de la liga. El token de la liga nunca llega a JavaScript.
// La forma de la respuesta ({ token, interviewId }) es la que espera el componente de captura.
export async function startCaptureHandler(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return errorResponse("forbidden");

  let outcome: StartCaptureOutcome;

  try {
    outcome = await createStartCaptureUseCase().execute();
  } catch (error) {
    return repositoryFailure(error);
  }

  if (outcome.kind === "started") {
    return noStoreJson({
      token: getSessionTokenOverride() ?? outcome.session.sdkToken,
      interviewId: outcome.session.interviewId,
    });
  }

  return errorResponse(outcome.kind);
}
