import { createHash } from "node:crypto";
import "server-only";

import type {
  AuthRepository,
  LoginCredentials,
} from "../../application/ports/auth.repository";
import type { ChangePasswordResult } from "../../domain/change-password-result";
import type { LoginResult } from "../../domain/login-result";
import type { MfaVerifyResult } from "../../domain/mfa-verify-result";
import type { RefreshResult } from "../../domain/refresh-result";

const RESULT_TTL_MS = 10_000;

type Flight = {
  readonly promise: Promise<RefreshResult>;
  expiresAt: number;
};

const globalState = globalThis as typeof globalThis & {
  __authRefreshFlights?: Map<string, Flight>;
};

globalState.__authRefreshFlights ??= new Map<string, Flight>();

const flights = globalState.__authRefreshFlights;

function flightKey(refreshToken: string, deviceId: string): string {
  return createHash("sha256")
    .update(`${deviceId}.${refreshToken}`)
    .digest("hex");
}

function sweep(now: number): void {
  for (const [key, flight] of flights) {
    if (flight.expiresAt <= now) flights.delete(key);
  }
}

export class SingleFlightAuthRepository implements AuthRepository {
  constructor(private readonly inner: AuthRepository) {}

  login(credentials: LoginCredentials, deviceId: string): Promise<LoginResult> {
    return this.inner.login(credentials, deviceId);
  }

  logout(refreshToken: string): Promise<void> {
    return this.inner.logout(refreshToken);
  }

  changePassword(
    accessToken: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<ChangePasswordResult> {
    return this.inner.changePassword(accessToken, currentPassword, newPassword);
  }

  verifyMfa(
    challengeToken: string,
    code: string,
    deviceId: string,
  ): Promise<MfaVerifyResult> {
    return this.inner.verifyMfa(challengeToken, code, deviceId);
  }

  refresh(refreshToken: string, deviceId: string): Promise<RefreshResult> {
    sweep(Date.now());

    const key = flightKey(refreshToken, deviceId);
    const existing = flights.get(key);

    if (existing) return existing.promise;

    const flight: Flight = {
      promise: this.inner.refresh(refreshToken, deviceId),
      expiresAt: Number.POSITIVE_INFINITY,
    };

    flights.set(key, flight);

    flight.promise.then(
      () => {
        flight.expiresAt = Date.now() + RESULT_TTL_MS;
      },
      () => {
        flights.delete(key);
      },
    );

    return flight.promise;
  }
}
