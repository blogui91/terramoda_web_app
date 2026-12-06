import type { AuthenticatedUser } from "../../domain/authenticated-user";
import { checkActivity } from "../../domain/session-activity";
import type { SessionStore } from "../ports/session-store";
import type { TokenVerifier } from "../ports/token-verifier";

export class ReadSessionUseCase {
  constructor(
    private readonly sessions: SessionStore,
    private readonly verifier: TokenVerifier,
  ) {}

  async execute(now: Date = new Date()): Promise<AuthenticatedUser | null> {
    const { accessToken, activity } = await this.sessions.read();

    if (!accessToken || !activity) return null;

    if (checkActivity(activity, now) !== "active") return null;

    const verification = await this.verifier.verifyAccessToken(accessToken);

    return verification.status === "valid" ? verification.user : null;
  }
}
