import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import type { SessionResolution } from "./application/dto/session-resolution";
import { ChangePasswordUseCase } from "./application/use-cases/change-password.use-case";
import { LoginUseCase } from "./application/use-cases/login.use-case";
import { LogoutUseCase } from "./application/use-cases/logout.use-case";
import { ReadSessionUseCase } from "./application/use-cases/read-session.use-case";
import { ResolveSessionUseCase } from "./application/use-cases/resolve-session.use-case";
import { VerifyMfaUseCase } from "./application/use-cases/verify-mfa.use-case";
import { CookieDeviceStore } from "./infrastructure/cookies/cookie-device.store";
import type { CookieJar } from "./infrastructure/cookies/cookie-jar";
import { CookieSessionStore } from "./infrastructure/cookies/cookie-session.store";
import { getNextCookieJar } from "./infrastructure/cookies/next-cookie.jar";
import { ProxyCookieJar } from "./infrastructure/cookies/proxy-cookie.jar";
import { EcomodaAuthRepository } from "./infrastructure/ecomoda/ecomoda-auth.repository";
import { JoseTokenVerifier } from "./infrastructure/ecomoda/jose-token.verifier";
import { SingleFlightAuthRepository } from "./infrastructure/ecomoda/single-flight-auth.repository";

export function createLoginUseCase(): LoginUseCase {
  return new LoginUseCase(
    new EcomodaAuthRepository(),
    new CookieSessionStore(getNextCookieJar),
    new CookieDeviceStore(getNextCookieJar),
  );
}

export function createLogoutUseCase(): LogoutUseCase {
  return new LogoutUseCase(
    new EcomodaAuthRepository(),
    new CookieSessionStore(getNextCookieJar),
  );
}

export function createReadSessionUseCase(): ReadSessionUseCase {
  return new ReadSessionUseCase(
    new CookieSessionStore(getNextCookieJar),
    new JoseTokenVerifier(),
  );
}

export function createResolveSessionUseCase(
  getJar: () => Promise<CookieJar>,
): ResolveSessionUseCase {
  const repository = new SingleFlightAuthRepository(
    new EcomodaAuthRepository(),
  );
  const sessions = new CookieSessionStore(getJar);

  return new ResolveSessionUseCase(
    repository,
    sessions,
    new CookieDeviceStore(getJar),
    new JoseTokenVerifier(),
    new LogoutUseCase(repository, sessions),
  );
}

export interface RequestSession {
  readonly resolution: SessionResolution;
  // Copia a la respuesta las cookies que el caso de uso renovó o borró.
  applyCookies(response: NextResponse): NextResponse;
}

// Para el proxy: ahí no existe cookies() de next/headers, así que las cookies se
// leen de la petición y se escriben en la respuesta que el proxy decida devolver.
export async function resolveRequestSession(
  request: NextRequest,
): Promise<RequestSession> {
  const jar = new ProxyCookieJar(request);
  const resolution = await createResolveSessionUseCase(
    async () => jar,
  ).execute();

  return {
    resolution,
    applyCookies: (response) => jar.applyTo(response),
  };
}

export function createVerifyMfaUseCase(): VerifyMfaUseCase {
  return new VerifyMfaUseCase(
    new EcomodaAuthRepository(),
    new CookieSessionStore(getNextCookieJar),
    new CookieDeviceStore(getNextCookieJar),
  );
}

export function createChangePasswordUseCase(): ChangePasswordUseCase {
  return new ChangePasswordUseCase(
    new EcomodaAuthRepository(),
    new CookieSessionStore(getNextCookieJar),
  );
}
