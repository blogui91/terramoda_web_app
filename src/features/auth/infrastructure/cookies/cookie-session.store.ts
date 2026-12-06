import "server-only";

import type {
  SessionStore,
  StoredSession,
} from "../../application/ports/session-store";
import type { MfaChallenge } from "../../domain/mfa-challenge";
import type { PasswordChangeSession, Session } from "../../domain/session";
import {
  ABSOLUTE_TIMEOUT_SECONDS,
  IDLE_TIMEOUT_SECONDS,
  type SessionActivity,
} from "../../domain/session-activity";
import { getSessionSecret } from "../security/session-secret";
import { decodeActivity, encodeActivity } from "./activity-cookie";
import { AUTH_COOKIE, baseCookieOptions } from "./auth-cookies";
import type { CookieJar } from "./cookie-jar";

const SESSION_COOKIES = [
  AUTH_COOKIE.access,
  AUTH_COOKIE.refresh,
  AUTH_COOKIE.active,
  AUTH_COOKIE.passwordChange,
  AUTH_COOKIE.mfa,
];

function removeExcept(jar: CookieJar, keep: string): void {
  for (const name of SESSION_COOKIES) {
    if (name !== keep) jar.delete(name);
  }
}

function remainingAbsoluteSeconds(activity: SessionActivity): number {
  const elapsed = Math.floor(
    (Date.now() - activity.startedAt.getTime()) / 1000,
  );

  return Math.max(1, ABSOLUTE_TIMEOUT_SECONDS - elapsed);
}

export class CookieSessionStore implements SessionStore {
  constructor(private readonly getJar: () => Promise<CookieJar>) {}

  async read(): Promise<StoredSession> {
    const jar = await this.getJar();
    const signedActivity = jar.get(AUTH_COOKIE.active);

    return {
      accessToken: jar.get(AUTH_COOKIE.access) ?? null,
      refreshToken: jar.get(AUTH_COOKIE.refresh) ?? null,
      activity: signedActivity
        ? decodeActivity(signedActivity, getSessionSecret())
        : null,
    };
  }

  async saveSession(
    session: Session,
    activity: SessionActivity,
  ): Promise<void> {
    const signedActivity = encodeActivity(activity, getSessionSecret());
    const jar = await this.getJar();

    jar.set(AUTH_COOKIE.access, session.accessToken, {
      ...baseCookieOptions(),
      expires: session.accessTokenExpiresAt,
    });
    jar.set(AUTH_COOKIE.refresh, session.refreshToken, {
      ...baseCookieOptions(),
      maxAge: remainingAbsoluteSeconds(activity),
    });
    jar.set(AUTH_COOKIE.active, signedActivity, {
      ...baseCookieOptions(),
      maxAge: IDLE_TIMEOUT_SECONDS,
    });
    jar.delete(AUTH_COOKIE.passwordChange);
    jar.delete(AUTH_COOKIE.mfa);
  }

  async saveActivity(activity: SessionActivity): Promise<void> {
    const signedActivity = encodeActivity(activity, getSessionSecret());
    const jar = await this.getJar();

    jar.set(AUTH_COOKIE.active, signedActivity, {
      ...baseCookieOptions(),
      maxAge: IDLE_TIMEOUT_SECONDS,
    });
  }

  async savePasswordChangeSession(
    session: PasswordChangeSession,
  ): Promise<void> {
    const jar = await this.getJar();

    jar.set(AUTH_COOKIE.passwordChange, session.accessToken, {
      ...baseCookieOptions(),
      expires: session.accessTokenExpiresAt,
    });

    removeExcept(jar, AUTH_COOKIE.passwordChange);
  }

  async saveMfaChallenge(challenge: MfaChallenge): Promise<void> {
    const jar = await this.getJar();

    jar.set(AUTH_COOKIE.mfa, challenge.token, {
      ...baseCookieOptions(),
      expires: challenge.expiresAt,
    });

    removeExcept(jar, AUTH_COOKIE.mfa);
  }

  async readMfaChallengeToken(): Promise<string | null> {
    const jar = await this.getJar();

    return jar.get(AUTH_COOKIE.mfa) ?? null;
  }

  async readPasswordChangeToken(): Promise<string | null> {
    const jar = await this.getJar();

    return jar.get(AUTH_COOKIE.passwordChange) ?? null;
  }

  async clear(): Promise<void> {
    const jar = await this.getJar();

    removeExcept(jar, "");
  }
}
