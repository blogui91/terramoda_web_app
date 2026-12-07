import type { StartCaptureOutcome } from "../dto/capture-outcomes";
import type { LinkTokenStore } from "../ports/link-token-store";
import type { OnboardingGateway } from "../ports/onboarding-gateway";

export class StartCaptureUseCase {
  constructor(
    private readonly gateway: OnboardingGateway,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(): Promise<StartCaptureOutcome> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    return this.gateway.startCapture(linkToken);
  }
}
