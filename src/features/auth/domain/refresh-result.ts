import type { Session } from "./session";

export type RefreshResult =
  | { readonly kind: "refreshed"; readonly session: Session }
  | { readonly kind: "rejected" };
