import type { ChangePasswordResult } from "../../domain/change-password-result";
import type { LoginResult } from "../../domain/login-result";
import type { MfaVerifyResult } from "../../domain/mfa-verify-result";
import type { RefreshResult } from "../../domain/refresh-result";
import type { Role } from "../../domain/role";

export type LoginCredentials = {
  readonly phone: string;
  readonly password: string;
  readonly portal: Role;
};

export interface AuthRepository {
  login(credentials: LoginCredentials, deviceId: string): Promise<LoginResult>;
  verifyMfa(
    challengeToken: string,
    code: string,
    deviceId: string,
  ): Promise<MfaVerifyResult>;
  refresh(refreshToken: string, deviceId: string): Promise<RefreshResult>;
  logout(refreshToken: string): Promise<void>;
  changePassword(
    accessToken: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<ChangePasswordResult>;
}
