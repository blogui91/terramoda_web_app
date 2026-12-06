import type { Role } from "../../domain/role";

export type LoginOutcome =
  | { readonly kind: "authenticated"; readonly role: Role }
  | { readonly kind: "mfa-required" }
  | { readonly kind: "password-change-required" }
  | { readonly kind: "invalid-credentials" }
  | { readonly kind: "locked" }
  | { readonly kind: "rate-limited"; readonly retryAfterSeconds?: number };
