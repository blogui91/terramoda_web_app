import { startActivity } from "../../domain/session-activity";
import type { LoginOutcome } from "../dto/login-outcome";
import type {
  AuthRepository,
  LoginCredentials,
} from "../ports/auth.repository";
import type { DeviceStore } from "../ports/device.store";
import type { SessionStore } from "../ports/session.store";

export class LoginUseCase {
  constructor(
    private readonly repository: AuthRepository,
    private readonly sessions: SessionStore,
    private readonly devices: DeviceStore,
  ) {}

  async execute(credentials: LoginCredentials): Promise<LoginOutcome> {
    const deviceId = await this.devices.getOrCreateDeviceId();
    const result = await this.repository.login(credentials, deviceId);

    switch (result.kind) {
      case "authenticated":
        await this.sessions.saveSession(
          result.session,
          startActivity(new Date()),
        );
        return {
          kind: "authenticated",
          role: result.session.role,
        };
      case "mfa-required":
        await this.sessions.saveMfaChallenge(result.challenge);
        return { kind: "mfa-required" };
      case "password-change-required":
        await this.sessions.savePasswordChangeSession(result.session);
        return { kind: "password-change-required" };
      case "invalid-credentials":
      case "locked":
      case "rate-limited":
        return result;
    }
  }
}
