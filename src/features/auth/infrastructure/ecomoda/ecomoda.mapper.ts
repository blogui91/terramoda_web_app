import type { z } from "zod";
import type { MfaChallenge } from "../../domain/mfa-challenge";
import type { Role } from "../../domain/role";
import type { PasswordChangeSession, Session } from "../../domain/session";
import type { mfaBodySchema, sessionBodySchema } from "./ecomoda.schemas";

type SessionBody = z.infer<typeof sessionBodySchema>;
type MfaBody = z.infer<typeof mfaBodySchema>;

const roleByScope: Record<SessionBody["scope"], Role> = {
  Admin: "admin",
  User: "employee",
};

function addSeconds(date: Date, seconds: number): Date {
  return new Date(date.getTime() + seconds * 1000);
}

export function toSession(body: SessionBody, now: Date): Session {
  return {
    accessToken: body.access_token,
    accessTokenExpiresAt: addSeconds(now, body.expires_in),
    refreshToken: body.refresh_token,
    role: roleByScope[body.scope],
  };
}

export function toPasswordChangeSession(
  body: SessionBody,
  now: Date,
): PasswordChangeSession {
  return {
    accessToken: body.access_token,
    accessTokenExpiresAt: addSeconds(now, body.expires_in),
  };
}

export function toMfaChallenge(body: MfaBody, now: Date): MfaChallenge {
  return {
    token: body.mfa_token,
    expiresAt: addSeconds(now, body.expires_in),
  };
}
