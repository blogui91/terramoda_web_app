import type { ChangePasswordResult } from "../../domain/change-password-result";

export type ChangePasswordOutcome =
  | ChangePasswordResult
  | { readonly kind: "no-session" };
