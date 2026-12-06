import type { Role } from "./role";

export type Session = {
  readonly accessToken: string;
  readonly accessTokenExpiresAt: Date;
  readonly refreshToken: string;
  readonly role: Role;
};

export type PasswordChangeSession = {
  readonly accessToken: string;
  readonly accessTokenExpiresAt: Date;
};
