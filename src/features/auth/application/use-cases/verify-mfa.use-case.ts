import { startActivity } from "../../domain/session-activity";
import type { MfaOutcome } from "../dto/mfa-outcome";
import type { AuthRepository } from "../ports/auth.repository";
import type { DeviceStore } from "../ports/device.store";
import type { SessionStore } from "../ports/session.store";

export class VerifyMfaUseCase {
  constructor(
    private readonly repository: AuthRepository,
    private readonly sessions: SessionStore,
    private readonly devices: DeviceStore,
  ) {}

  async execute(code: string): Promise<MfaOutcome> {
    const challengeToken = await this.sessions.readMfaChallengeToken();

    if (!challengeToken) return { kind: "no-challenge" };

    const deviceId = await this.devices.getOrCreateDeviceId();
    const result = await this.repository.verifyMfa(
      challengeToken,
      code,
      deviceId,
    );

    switch (result.kind) {
      case "authenticated":
        await this.sessions.saveSession(
          result.session,
          startActivity(new Date()),
        );
        return { kind: "authenticated", role: result.session.role };
      case "password-change-required":
        await this.sessions.savePasswordChangeSession(result.session);
        return { kind: "password-change-required" };
      case "invalid-code":
      case "rate-limited":
        return result;
    }
  }
}
