import type { LoginResult } from "../../domain/login-result";
import type { Role } from "../../domain/role";

export type LoginCredentials = {
  readonly phone: string;
  readonly password: string;
  readonly portal: Role;
};

export interface AuthGateway {
  login(credentials: LoginCredentials): Promise<LoginResult>;
}
