import type { AcceptConsentResult } from "../../domain/consent-result";
import type { LinkTokenStore } from "../ports/link-token-store";
import type { OnboardingGateway } from "../ports/onboarding-gateway";

export type AcceptConsentOutcome =
  | AcceptConsentResult
  | { readonly kind: "no-link" };

export class AcceptConsentUseCase {
  constructor(
    private readonly gateway: OnboardingGateway,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(): Promise<AcceptConsentOutcome> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    return this.gateway.acceptConsent(linkToken);
  }
}
