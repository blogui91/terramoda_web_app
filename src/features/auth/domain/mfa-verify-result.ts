import type { PasswordChangeSession, Session } from "./session";

export type MfaVerifyResult =
  | { readonly kind: "authenticated"; readonly session: Session }
  | {
      readonly kind: "password-change-required";
      readonly session: PasswordChangeSession;
    }
  | { readonly kind: "invalid-code" }
  | { readonly kind: "rate-limited"; readonly retryAfterSeconds?: number };
