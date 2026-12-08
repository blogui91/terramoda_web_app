export type HandoffLinkOutcome =
  | { readonly kind: "ready"; readonly url: string }
  | { readonly kind: "no-link" };
