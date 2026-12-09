import { getSession } from "@terramoda/features/onboarding/server/core";
import {
  linkCookieName,
  linkCookieOptions,
} from "@terramoda/features/onboarding/server/link-cookie";
import {
  PATHS,
  pathForFailure,
} from "@terramoda/features/onboarding/server/session";
import { NextResponse } from "next/server";

// Aquí aterriza la liga del correo: /onboarding/<token>
//  1. Core dice si el token sirve.
//  2. Si sirve, lo guardamos en una cookie HttpOnly.
//  3. Redirigimos a /onboarding (el token ya no aparece en la URL).
// La URL con el token nunca se muestra como página: esto es solo una puerta.

const TOKEN_FORMAT = /^[A-Za-z0-9._~-]{1,256}$/;

function redirectTo(path: string) {
  // Location relativa: el navegador la resuelve contra el mismo sitio.
  return new NextResponse(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "no-store" },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  if (!TOKEN_FORMAT.test(token)) return redirectTo(PATHS.invalidLink);

  const result = await getSession(token);

  if (!result.ok) return redirectTo(pathForFailure(result.status));

  const response = redirectTo(PATHS.start);

  response.cookies.set(linkCookieName, token, linkCookieOptions);

  return response;
}
