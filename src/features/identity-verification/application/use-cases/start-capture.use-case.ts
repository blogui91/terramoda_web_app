import type { StartCaptureOutcome } from "../dto/capture-outcomes";
import type { LinkTokenStore } from "../ports/link-token.store";
import type { OnboardingRepository } from "../ports/onboarding.repository";

export class StartCaptureUseCase {
  constructor(
    private readonly repository: OnboardingRepository,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(): Promise<StartCaptureOutcome> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    return this.repository.startCapture(linkToken);
  }
}
