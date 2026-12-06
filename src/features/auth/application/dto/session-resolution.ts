import type { AuthenticatedUser } from "../../domain/authenticated-user";

export type SessionEndReason = "idle" | "absolute" | "invalid" | "rejected";

export type SessionResolution =
  | { readonly kind: "anonymous" }
  | { readonly kind: "authenticated"; readonly user: AuthenticatedUser }
  | { readonly kind: "ended"; readonly reason: SessionEndReason }
  | { readonly kind: "unavailable" };
