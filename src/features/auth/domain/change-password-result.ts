export type ChangePasswordResult =
  | { readonly kind: "changed" }
  | { readonly kind: "wrong-current-password" }
  | { readonly kind: "password-rejected" }
  | { readonly kind: "rate-limited"; readonly retryAfterSeconds?: number };
