import { AuthRepositoryError } from "../errors/auth-repository.error";
import type { AuthRepository } from "../ports/auth.repository";
import type { SessionStore } from "../ports/session.store";

export class LogoutUseCase {
  constructor(
    private readonly repository: AuthRepository,
    private readonly sessions: SessionStore,
  ) {}

  async execute(): Promise<void> {
    const { refreshToken } = await this.sessions.read();

    try {
      if (refreshToken) await this.repository.logout(refreshToken);
    } catch (error) {
      if (!(error instanceof AuthRepositoryError)) throw error;

      console.error(`[auth] ${error.name} ${error.message}`);
    } finally {
      await this.sessions.clear();
    }
  }
}
