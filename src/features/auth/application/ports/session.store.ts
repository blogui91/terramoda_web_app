import type { MfaChallenge } from "../../domain/mfa-challenge";
import type { PasswordChangeSession, Session } from "../../domain/session";
import type { SessionActivity } from "../../domain/session-activity";

export type StoredSession = {
  readonly accessToken: string | null;
  readonly refreshToken: string | null;
  readonly activity: SessionActivity | null;
};

export interface SessionStore {
  read(): Promise<StoredSession>;
  saveSession(session: Session, activity: SessionActivity): Promise<void>;
  saveActivity(activity: SessionActivity): Promise<void>;
  savePasswordChangeSession(session: PasswordChangeSession): Promise<void>;
  saveMfaChallenge(challenge: MfaChallenge): Promise<void>;
  clear(): Promise<void>;
  readMfaChallengeToken(): Promise<string | null>;
  readPasswordChangeToken(): Promise<string | null>;
}
