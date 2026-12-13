import type { IncodeSdk } from "../ports/incode.sdk";

export class ActivateVerificationSessionUseCase {
  constructor(private readonly sdk: IncodeSdk) {}

  async execute(token: string): Promise<void> {
    if (!token.trim()) throw new Error("Invalid session token");
    await this.sdk.initialize();
    await this.sdk.activateSession(token);
  }
}
