import "server-only";

import type { z } from "zod";
import { AuthRepositoryError } from "../../application/errors/auth-repository.error";
import type {
  AuthRepository,
  LoginCredentials,
} from "../../application/ports/auth.repository";
import type { ChangePasswordResult } from "../../domain/change-password-result";
import type { LoginResult } from "../../domain/login-result";
import type { MfaVerifyResult } from "../../domain/mfa-verify-result";
import type { RefreshResult } from "../../domain/refresh-result";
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

export class EcomodaAuthRepository implements AuthRepository {
  async login(
    credentials: LoginCredentials,
    deviceId: string,
  ): Promise<LoginResult> {
    const response = await postJson("login", {
      identifier: credentials.phone,
      identifier_type: "PHONE",
      password: credentials.password,
      device_id: deviceId,
      app_id: APP_ID_BY_PORTAL[credentials.portal],
    });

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
        throw unexpectedStatus(response.status);
    }
  }

  async refresh(
    refreshToken: string,
    deviceId: string,
  ): Promise<RefreshResult> {
    const response = await postJson("refresh", {
      refresh_token: refreshToken,
      device_id: deviceId,
    });

    switch (response.status) {
      case 200: {
        const parsed = sessionBodySchema.safeParse(await readJson(response));

        if (!parsed.success) throw invalidBody(parsed.error);

        // NOTE: Verify which cases this condition will be true
        if (parsed.data.must_change_password) return { kind: "rejected" };

        return {
          kind: "refreshed",
          session: toSession(parsed.data, new Date()),
        };
      }
      case 401:
        return { kind: "rejected" };
      default:
        throw unexpectedStatus(response.status);
    }
  }

  async verifyMfa(
    challengeToken: string,
    code: string,
    deviceId: string,
  ): Promise<MfaVerifyResult> {
    const response = await postJson("mfa/verify", {
      mfa_token: challengeToken,
      totp_code: code,
      device_id: deviceId,
    });

    switch (response.status) {
      case 200: {
        const parsed = sessionBodySchema.safeParse(await readJson(response));

        if (!parsed.success) throw invalidBody(parsed.error);

        const now = new Date();

        return parsed.data.must_change_password
          ? {
              kind: "password-change-required",
              session: toPasswordChangeSession(parsed.data, now),
            }
          : { kind: "authenticated", session: toSession(parsed.data, now) };
      }
      case 401:
        return { kind: "invalid-code" };
      case 429:
        return {
          kind: "rate-limited",
          retryAfterSeconds: parseRetryAfter(
            response.headers.get("Retry-After"),
          ),
        };
      default:
        throw unexpectedStatus(response.status);
    }
  }

  async changePassword(
    accessToken: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<ChangePasswordResult> {
    const response = await postJson(
      "change-password",
      { current_password: currentPassword, new_password: newPassword },
      accessToken,
    );

    switch (response.status) {
      case 200:
        return { kind: "changed" };
      case 400:
        return { kind: "password-rejected" };
      case 401:
        return { kind: "wrong-current-password" };
      case 429:
        return {
          kind: "rate-limited",
          retryAfterSeconds: parseRetryAfter(
            response.headers.get("Retry-After"),
          ),
        };
      default:
        throw unexpectedStatus(response.status);
    }
  }

  async logout(refreshToken: string): Promise<void> {
    const response = await postJson("logout", { refreshToken });

    if (!response.ok) throw unexpectedStatus(response.status);
  }
}

async function postJson(
  path: string,
  body: unknown,
  bearerToken?: string,
): Promise<Response> {
  const { baseUrl, spokeCode } = getEcomodaConfig();

  try {
    return await fetch(`${baseUrl}/api/v1/spokes/${spokeCode}/auth/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new AuthRepositoryError(
      "No fue posible contactar el servicio de autenticación",
      { cause: error },
    );
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    throw new AuthRepositoryError(
      "El servicio de autenticación devolvió una respuesta que no es JSON",
      { cause: error },
    );
  }
}

function unexpectedStatus(status: number): AuthRepositoryError {
  return new AuthRepositoryError(
    `El servicio de autenticación respondió ${status}`,
  );
}

function invalidBody(error: z.ZodError): AuthRepositoryError {
  const fields = error.issues
    .map((issue) => issue.path.join(".") || "(raíz)")
    .join(", ");

  return new AuthRepositoryError(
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
