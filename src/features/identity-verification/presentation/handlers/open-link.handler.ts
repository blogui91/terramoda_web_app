import "server-only";

import { NextResponse } from "next/server";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { createOpenLinkUseCase } from "../../composition.server";
import type { LinkLookupResult } from "../../domain/link-lookup-result";
import {
  destinationFor,
  UNAVAILABLE_PATH,
} from "../session/onboarding-destination";

// La liga que llega por correo/SMS cae aquí. Solo LEE de Core (los escáneres de
// correo abren las ligas antes que la persona): guarda el token en una cookie
// HttpOnly y redirige a una URL sin token, para que no quede en el historial,
// en capturas de pantalla ni en el Referer de ninguna petición posterior.
export async function openLinkHandler(
  request: Request,
  linkToken: string,
): Promise<NextResponse> {
  let result: LinkLookupResult;

  try {
    result = await createOpenLinkUseCase().execute(linkToken);
  } catch (error) {
    if (error instanceof OnboardingRepositoryError) {
      console.error(`[onboarding] ${error.name}: ${error.message}`);

      return redirectTo(request, UNAVAILABLE_PATH);
    }

    throw error;
  }

  return redirectTo(request, destinationFor(result));
}

function redirectTo(request: Request, path: string): NextResponse {
  const response = NextResponse.redirect(new URL(path, request.url));

  response.headers.set("Cache-Control", "no-store");

  return response;
}
