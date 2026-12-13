import type { AuthenticatedUser } from "../../domain/authenticated-user";

export type TokenVerification =
  | {
      readonly status: "valid";
      readonly user: AuthenticatedUser;
      readonly expiresAt: Date;
    }
  | { readonly status: "expired" }
  | { readonly status: "invalid" };

export interface TokenVerifier {
  verifyAccessToken(token: string): Promise<TokenVerification>;
}
