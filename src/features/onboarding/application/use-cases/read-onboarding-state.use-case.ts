import type { OnboardingState } from "../dto/onboarding-state";
import type { LinkTokenStore } from "../ports/link-token-store";
import type { OnboardingGateway } from "../ports/onboarding-gateway";

// Solo lee: no borra la cookie aunque la liga ya no sirva, porque se ejecuta al
// renderizar páginas, donde Next no permite modificar cookies.
export class ReadOnboardingStateUseCase {
  constructor(
    private readonly gateway: OnboardingGateway,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(): Promise<OnboardingState> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    return this.gateway.lookupLink(linkToken);
  }
}
