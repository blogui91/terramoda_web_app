import "server-only";

import type { z } from "zod";
import { AuthGatewayError } from "../../application/errors/auth-gateway-error";
import type {
  AuthGateway,
  LoginCredentials,
} from "../../application/ports/auth-gateway";
import type { LoginResult } from "../../domain/login-result";
import type { Role } from "../../domain/role";
import { getEcomodaConfig } from "./ecomoda.config";
import {
  toMfaChallenge,
  toPasswordChangeSession,
  toSession,
} from "./ecomoda.mapper";
import { mfaBodySchema, sessionBodySchema } from "./ecomoda.schemas";

const APP_ID_BY_PORTAL: Record<Role, string> = {
  admin: "terramoda-web-admin",
  employee: "terramoda-web-app",
};

export class EcomodaAuthGateway implements AuthGateway {
  async login(credentials: LoginCredentials): Promise<LoginResult> {
    const { baseUrl, spokeCode } = getEcomodaConfig();
    const appId = APP_ID_BY_PORTAL[credentials.portal];

    let response: Response;

    try {
      response = await fetch(
        `${baseUrl}/api/v1/spokes/${spokeCode}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            identifier: credentials.phone,
            identifier_type: "PHONE",
            password: credentials.password,
            device_id: appId,
            app_id: appId,
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        },
      );
    } catch (error) {
      throw new AuthGatewayError(
        "No fue posible contactar el servicio de autenticación",
        { cause: error },
      );
    }

    const now = new Date();

    switch (response.status) {
      case 200: {
        const parsed = sessionBodySchema.safeParse(await readJson(response));

        if (!parsed.success) {
          throw invalidBody(parsed.error);
        }

        return parsed.data.must_change_password
          ? {
              kind: "password-change-required",
              session: toPasswordChangeSession(parsed.data, now),
            }
          : {
              kind: "authenticated",
              session: toSession(parsed.data, now),
            };
      }
      case 202: {
        const parsed = mfaBodySchema.safeParse(await readJson(response));

        if (!parsed.success) throw invalidBody(parsed.error);

        return {
          kind: "mfa-required",
          challenge: toMfaChallenge(parsed.data, now),
        };
      }
      case 401: {
        return { kind: "invalid-credentials" };
      }
      case 423: {
        return { kind: "locked" };
      }
      case 429: {
        return {
          kind: "rate-limited",
          retryAfterSeconds: parseRetryAfter(
            response.headers.get("Retry-After"),
          ),
        };
      }
      default:
        throw new AuthGatewayError(
          `El servicio de autenticación respondió ${response.status}`,
        );
    }
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    throw new AuthGatewayError(
      "El servicio de autenticación devolvió una respuesta que no es JSON",
      { cause: error },
    );
  }
}

function invalidBody(error: z.ZodError): AuthGatewayError {
  const fields = error.issues
    .map((issue) => issue.path.join(".") || "(raíz)")
    .join(", ");

  return new AuthGatewayError(
    `Respuesta inesperada del servicio de autenticación. Campos inválidos: ${fields}`,
  );
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;

  const seconds = Number(value);

  return Number.isFinite(seconds) && seconds >= 0
    ? Math.ceil(seconds)
    : undefined;
}
