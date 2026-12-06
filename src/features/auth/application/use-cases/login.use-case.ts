import type { LoginOutcome } from "../dto/login-outcome";
import type { AuthGateway, LoginCredentials } from "../ports/auth-gateway";
import type { SessionStore } from "../ports/session-store";

export class LoginUseCase {
  constructor(
    private readonly gateway: AuthGateway,
    private readonly sessions: SessionStore,
  ) {}

  async execute(credentials: LoginCredentials): Promise<LoginOutcome> {
    const result = await this.gateway.login(credentials);

    switch (result.kind) {
      case "authenticated":
        await this.sessions.saveSession(result.session);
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
