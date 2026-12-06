import "server-only";

import { cookies } from "next/headers";
import type { SessionStore } from "../../application/ports/session-store";
import type { MfaChallenge } from "../../domain/mfa-challenge";
import type { PasswordChangeSession, Session } from "../../domain/session";
import {
  ABSOLUTE_TIMEOUT_SECONDS,
  IDLE_TIMEOUT_SECONDS,
  startActivity,
} from "../../domain/session-activity";
import { getSessionSecret } from "../security/session-secret";
import { encodeActivity } from "./activity-cookie";
import { AUTH_COOKIE, baseCookieOptions } from "./auth-cookies";

export class CookieSessionStore implements SessionStore {
  async saveSession(session: Session): Promise<void> {
    const activity = encodeActivity(
      startActivity(new Date()),
      getSessionSecret(),
    );
    const store = await cookies();

    store.set(AUTH_COOKIE.access, session.accessToken, {
      ...baseCookieOptions(),
      expires: session.accessTokenExpiresAt,
    });
    store.set(AUTH_COOKIE.refresh, session.refreshToken, {
      ...baseCookieOptions(),
      maxAge: ABSOLUTE_TIMEOUT_SECONDS,
    });
    store.set(AUTH_COOKIE.active, activity, {
      ...baseCookieOptions(),
      maxAge: IDLE_TIMEOUT_SECONDS,
    });
    store.delete(AUTH_COOKIE.passwordChange);
    store.delete(AUTH_COOKIE.mfa);
  }

  async savePasswordChangeSession(
    session: PasswordChangeSession,
  ): Promise<void> {
    const store = await cookies();

    store.set(AUTH_COOKIE.passwordChange, session.accessToken, {
      ...baseCookieOptions(),
      expires: session.accessTokenExpiresAt,
    });

    store.delete(AUTH_COOKIE.access);
    store.delete(AUTH_COOKIE.refresh);
    store.delete(AUTH_COOKIE.active);
    store.delete(AUTH_COOKIE.mfa);
  }

  async saveMfaChallenge(challenge: MfaChallenge): Promise<void> {
    const store = await cookies();

    store.set(AUTH_COOKIE.mfa, challenge.token, {
      ...baseCookieOptions(),
      expires: challenge.expiresAt,
    });

    store.delete(AUTH_COOKIE.access);
    store.delete(AUTH_COOKIE.refresh);
    store.delete(AUTH_COOKIE.active);
    store.delete(AUTH_COOKIE.passwordChange);
  }
}
