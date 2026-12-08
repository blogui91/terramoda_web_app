import "server-only";

import { createGetHandoffLinkUseCase } from "../../composition.server";
import { errorResponse, noStoreJson } from "./responses";
import { isSameOrigin } from "./same-origin";

// BFF del QR de escritorio: entrega la liga del empleado solo cuando la pantalla de
// escritorio la pide (así el token no viaja en el HTML inicial ni llega al teléfono).
// Sin la cookie de la liga responde 401; con otro origen, 403.
export async function handoffLinkHandler(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return errorResponse("forbidden");

  const outcome = await createGetHandoffLinkUseCase().execute();

  if (outcome.kind === "ready") return noStoreJson({ url: outcome.url });

  return errorResponse(outcome.kind);
}
