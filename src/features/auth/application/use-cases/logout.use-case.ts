import { AuthGatewayError } from "../errors/auth-gateway-error";
import type { AuthGateway } from "../ports/auth-gateway";
import type { SessionStore } from "../ports/session-store";

export class LogoutUseCase {
  constructor(
    private readonly gateway: AuthGateway,
    private readonly sessions: SessionStore,
  ) {}

  async execute(): Promise<void> {
    const { refreshToken } = await this.sessions.read();

    try {
      if (refreshToken) await this.gateway.logout(refreshToken);
    } catch (error) {
      if (!(error instanceof AuthGatewayError)) throw error;

      console.error(`[auth] ${error.name} ${error.message}`);
    } finally {
      await this.sessions.clear();
    }
  }
}
