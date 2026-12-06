import type { Role } from "../../domain/role";

export type MfaOutcome =
  | { readonly kind: "authenticated"; readonly role: Role }
  | { readonly kind: "password-change-required" }
  | { readonly kind: "no-challenge" }
  | { readonly kind: "invalid-code" }
  | { readonly kind: "rate-limited"; readonly retryAfterSeconds?: number };
