import type { ChangePasswordOutcome } from "../dto/change-password-outcome";
import type { AuthRepository } from "../ports/auth.repository";
import type { SessionStore } from "../ports/session.store";

export class ChangePasswordUseCase {
  constructor(
    private readonly repository: AuthRepository,
    private readonly sessions: SessionStore,
  ) {}

  async execute(
    currentPassword: string,
    newPassword: string,
  ): Promise<ChangePasswordOutcome> {
    const accessToken = await this.sessions.readPasswordChangeToken();

    if (!accessToken) return { kind: "no-session" };

    const result = await this.repository.changePassword(
      accessToken,
      currentPassword,
      newPassword,
    );

    if (result.kind === "changed") await this.sessions.clear();

    return result;
  }
}
