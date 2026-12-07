import "server-only";

import { type NextRequest, NextResponse } from "next/server";
import type { SessionEndReason } from "../../application/dto/session-resolution";
import { createResolveSessionUseCase } from "../../composition";
import { ProxyCookieJar } from "../../infrastructure/cookies/proxy-cookie.jar";

const LOGIN_PATH = "/login";
const PUBLIC_PATHS = [
  LOGIN_PATH,
  "/verify-identity",
  "/change-password",
  "/onboarding",
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store");

  return response;
}

function redirectToLogin(
  request: NextRequest,
  jar: ProxyCookieJar,
  reason?: SessionEndReason,
): NextResponse {
  const url = new URL(LOGIN_PATH, request.url);

  if (reason) url.searchParams.set("notice", reason);

  return noStore(jar.applyTo(NextResponse.redirect(url)));
}

export async function authProxy(request: NextRequest): Promise<NextResponse> {
  if (isPublic(request.nextUrl.pathname)) return NextResponse.next();

  const jar = new ProxyCookieJar(request);
  const resolution = await createResolveSessionUseCase(
    async () => jar,
  ).execute();

  switch (resolution.kind) {
    case "authenticated":
      return noStore(jar.applyTo(NextResponse.next()));
    case "anonymous":
      return redirectToLogin(request, jar);
    case "ended":
      return redirectToLogin(request, jar, resolution.reason);
    case "unavailable":
      return noStore(
        jar.applyTo(
          new NextResponse("Servicio no disponible. Intenta de nuevo.", {
            status: 503,
            headers: { "Retry-After": "5" },
          }),
        ),
      );
  }
}
