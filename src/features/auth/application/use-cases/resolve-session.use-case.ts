import type { RefreshResult } from "../../domain/refresh-result";
import {
  checkActivity,
  type SessionActivity,
  touchActivity,
} from "../../domain/session-activity";
import type {
  SessionEndReason,
  SessionResolution,
} from "../dto/session-resolution";
import { AuthRepositoryError } from "../errors/auth-repository.error";
import type { AuthRepository } from "../ports/auth.repository";
import type { DeviceStore } from "../ports/device.store";
import type { SessionStore } from "../ports/session.store";
import type { TokenVerification, TokenVerifier } from "../ports/token.verifier";
import type { LogoutUseCase } from "./logout.use-case";

const REFRESH_MARGIN_MS = 60_000;

type Options = {
  readonly now?: Date;
  readonly countsAsActivity?: boolean;
};

export class ResolveSessionUseCase {
  constructor(
    private readonly repository: AuthRepository,
    private readonly sessions: SessionStore,
    private readonly devices: DeviceStore,
    private readonly verifier: TokenVerifier,
    private readonly logout: LogoutUseCase,
  ) {}

  async execute({
    now = new Date(),
    countsAsActivity = true,
  }: Options = {}): Promise<SessionResolution> {
    const stored = await this.sessions.read();

    if (!stored.accessToken && !stored.refreshToken && !stored.activity) {
      return { kind: "anonymous" };
    }

    if (!stored.activity) return this.end("idle");

    const status = checkActivity(stored.activity, now);

    if (status === "absolute-expired") return this.end("absolute");
    if (status === "idle-expired") return this.end("idle");

    const activity = countsAsActivity
      ? touchActivity(stored.activity, now)
      : stored.activity;

    const verification: TokenVerification = stored.accessToken
      ? await this.verifier.verifyAccessToken(stored.accessToken)
      : { status: "expired" };

    if (verification.status === "invalid") return this.end("invalid");

    if (
      verification.status === "valid" &&
      verification.expiresAt.getTime() - now.getTime() > REFRESH_MARGIN_MS
    ) {
      await this.persistActivity(activity, countsAsActivity);

      return { kind: "authenticated", user: verification.user };
    }

    return this.renew(
      stored.refreshToken,
      activity,
      verification,
      countsAsActivity,
    );
  }

  private async renew(
    refreshToken: string | null,
    activity: SessionActivity,
    current: TokenVerification,
    countsAsActivity: boolean,
  ): Promise<SessionResolution> {
    if (!refreshToken) return this.end("invalid");

    let result: RefreshResult;

    try {
      const deviceId = await this.devices.getOrCreateDeviceId();
      result = await this.repository.refresh(refreshToken, deviceId);
    } catch (error) {
      if (!(error instanceof AuthRepositoryError)) throw error;

      console.error(`[auth] ${error.name}: ${error.message}`);

      if (current.status === "valid") {
        await this.persistActivity(activity, countsAsActivity);

        return { kind: "authenticated", user: current.user };
      }

      return { kind: "unavailable" };
    }

    if (result.kind === "rejected") {
      return this.end("rejected");
    }

    const renewed = await this.verifier.verifyAccessToken(
      result.session.accessToken,
    );

    if (renewed.status !== "valid") return this.end("invalid");

    await this.sessions.saveSession(result.session, activity);

    return { kind: "authenticated", user: renewed.user };
  }

  private async persistActivity(
    activity: SessionActivity,
    countsAsActivity: boolean,
  ) {
    if (countsAsActivity) {
      await this.sessions.saveActivity(activity);
    }
  }

  private async end(reason: SessionEndReason): Promise<SessionResolution> {
    await this.logout.execute();

    return { kind: "ended", reason };
  }
}
