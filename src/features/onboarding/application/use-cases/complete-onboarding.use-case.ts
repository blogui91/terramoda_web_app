import type { CompleteOnboardingInput } from "../../domain/additional-data";
import type { CompleteOnboardingOutcome } from "../dto/complete-onboarding-outcome";
import type { LinkTokenStore } from "../ports/link-token-store";
import type { OnboardingGateway } from "../ports/onboarding-gateway";

export class CompleteOnboardingUseCase {
  constructor(
    private readonly gateway: OnboardingGateway,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(
    input: CompleteOnboardingInput,
  ): Promise<CompleteOnboardingOutcome> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    const result = await this.gateway.complete(linkToken, input);

    // La liga ya cumplió su propósito: ya no debe quedar en el navegador.
    if (result.kind === "completed") await this.links.clear();

    return result;
  }
}
