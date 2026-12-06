import type { MfaChallenge } from "../../domain/mfa-challenge";
import type { PasswordChangeSession, Session } from "../../domain/session";

export interface SessionStore {
  saveSession(session: Session): Promise<void>;
  savePasswordChangeSession(session: PasswordChangeSession): Promise<void>;
  saveMfaChallenge(challenge: MfaChallenge): Promise<void>;
}
