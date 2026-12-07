import type { VerificationStatus } from "../../domain/onboarding-session";
import type { FinishCaptureOutcome } from "../dto/capture-outcomes";
import type { CaptureSimulator } from "../ports/capture-simulator";
import type { LinkTokenStore } from "../ports/link-token-store";

export class SimulateCaptureUseCase {
  constructor(
    private readonly simulator: CaptureSimulator,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(result: VerificationStatus): Promise<FinishCaptureOutcome> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    return this.simulator.simulate(linkToken, result);
  }
}
