import type { MfaChallenge } from "./mfa-challenge";
import type { PasswordChangeSession, Session } from "./session";

export type LoginResult =
  | { readonly kind: "authenticated"; readonly session: Session }
  | { readonly kind: "mfa-required"; readonly challenge: MfaChallenge }
  | {
      readonly kind: "password-change-required";
      readonly session: PasswordChangeSession;
    }
  | { readonly kind: "invalid-credentials" }
  | { readonly kind: "locked" }
  | { readonly kind: "rate-limited"; readonly retryAfterSeconds?: number };
