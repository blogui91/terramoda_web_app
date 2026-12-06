import type { Role } from "./role";

export type AuthenticatedUser = {
  readonly id: string;
  readonly role: Role;
};
