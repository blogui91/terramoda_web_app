import { type Mock, vi } from "vitest";
import type { AuthRepository } from "../application/ports/auth.repository";
import type { DeviceStore } from "../application/ports/device.store";
import type {
  SessionStore,
  StoredSession,
} from "../application/ports/session.store";
import type {
  TokenVerification,
  TokenVerifier,
} from "../application/ports/token.verifier";
import type { MfaChallenge } from "../domain/mfa-challenge";
import type { PasswordChangeSession, Session } from "../domain/session";
import type { SessionActivity } from "../domain/session-activity";
import type {
  CookieJar,
  CookieOptions,
} from "../infrastructure/cookies/cookie-jar";

export const NOW = new Date("2026-01-01T09:00:00.000Z");

export function after(base: Date, seconds: number): Date {
  return new Date(base.getTime() + seconds * 1000);
}

export function aSession(overrides: Partial<Session> = {}): Session {
  return {
    accessToken: "access-1",
    accessTokenExpiresAt: after(NOW, 15 * 60),
    refreshToken: "refresh-1",
    role: "employee",
    ...overrides,
  };
}

export function aPasswordChangeSession(): PasswordChangeSession {
  return {
    accessToken: "restricted-access-1",
    accessTokenExpiresAt: after(NOW, 15 * 60),
  };
}

export function aChallenge(): MfaChallenge {
  return { token: "mfa-token-1", expiresAt: after(NOW, 5 * 60) };
}

export function anActivity(
  startedAt: Date = NOW,
  lastActivityAt: Date = startedAt,
): SessionActivity {
  return { startedAt, lastActivityAt };
}

export function aValidVerification(
  overrides: Partial<Extract<TokenVerification, { status: "valid" }>> = {},
): TokenVerification {
  return {
    status: "valid",
    user: { id: "user-1", role: "employee" },
    expiresAt: after(NOW, 15 * 60),
    ...overrides,
  };
}

export type RepositoryMock = {
  [K in keyof AuthRepository]: Mock<AuthRepository[K]>;
};

export function createRepositoryMock(): RepositoryMock {
  return {
    login: vi.fn<AuthRepository["login"]>(),
    verifyMfa: vi.fn<AuthRepository["verifyMfa"]>(),
    refresh: vi.fn<AuthRepository["refresh"]>(),
    logout: vi.fn<AuthRepository["logout"]>().mockResolvedValue(undefined),
    changePassword: vi.fn<AuthRepository["changePassword"]>(),
  };
}

export function createVerifierMock(): {
  verifyAccessToken: Mock<TokenVerifier["verifyAccessToken"]>;
} {
  return { verifyAccessToken: vi.fn<TokenVerifier["verifyAccessToken"]>() };
}

export class FixedDeviceStore implements DeviceStore {
  constructor(readonly deviceId = "device-1") {}

  async getOrCreateDeviceId(): Promise<string> {
    return this.deviceId;
  }
}

/** Almacén en memoria que imita las reglas del almacén real de cookies. */
export class InMemorySessionStore implements SessionStore {
  accessToken: string | null;
  refreshToken: string | null;
  activity: SessionActivity | null;
  mfaToken: string | null = null;
  passwordChangeToken: string | null = null;
  readonly operations: string[] = [];

  constructor(initial: Partial<StoredSession> = {}) {
    this.accessToken = initial.accessToken ?? null;
    this.refreshToken = initial.refreshToken ?? null;
    this.activity = initial.activity ?? null;
  }

  async read(): Promise<StoredSession> {
    return {
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      activity: this.activity,
    };
  }

  async saveSession(
    session: Session,
    activity: SessionActivity,
  ): Promise<void> {
    this.operations.push("saveSession");
    this.accessToken = session.accessToken;
    this.refreshToken = session.refreshToken;
    this.activity = activity;
    this.mfaToken = null;
    this.passwordChangeToken = null;
  }

  async saveActivity(activity: SessionActivity): Promise<void> {
    this.operations.push("saveActivity");
    this.activity = activity;
  }

  async savePasswordChangeSession(
    session: PasswordChangeSession,
  ): Promise<void> {
    this.operations.push("savePasswordChangeSession");
    this.clearAll();
    this.passwordChangeToken = session.accessToken;
  }

  async saveMfaChallenge(challenge: MfaChallenge): Promise<void> {
    this.operations.push("saveMfaChallenge");
    this.clearAll();
    this.mfaToken = challenge.token;
  }

  async clear(): Promise<void> {
    this.operations.push("clear");
    this.clearAll();
  }

  async readMfaChallengeToken(): Promise<string | null> {
    return this.mfaToken;
  }

  async readPasswordChangeToken(): Promise<string | null> {
    return this.passwordChangeToken;
  }

  private clearAll(): void {
    this.accessToken = null;
    this.refreshToken = null;
    this.activity = null;
    this.mfaToken = null;
    this.passwordChangeToken = null;
  }
}

export class FakeCookieJar implements CookieJar {
  readonly cookies = new Map<
    string,
    { value: string; options?: CookieOptions }
  >();
  readonly deleted: string[] = [];

  constructor(initial: Record<string, string> = {}) {
    for (const [name, value] of Object.entries(initial)) {
      this.cookies.set(name, { value });
    }
  }

  get(name: string): string | undefined {
    return this.cookies.get(name)?.value;
  }

  set(name: string, value: string, options: CookieOptions): void {
    this.cookies.set(name, { value, options });
  }

  delete(name: string): void {
    this.deleted.push(name);
    this.cookies.delete(name);
  }

  optionsOf(name: string): CookieOptions | undefined {
    return this.cookies.get(name)?.options;
  }
}
