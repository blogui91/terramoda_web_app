import type { AcceptConsentResult } from "../../domain/consent-result";
import type { LinkTokenStore } from "../ports/link-token.store";
import type { OnboardingRepository } from "../ports/onboarding.repository";

export type AcceptConsentOutcome =
  | AcceptConsentResult
  | { readonly kind: "no-link" };

export class AcceptConsentUseCase {
  constructor(
    private readonly repository: OnboardingRepository,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(): Promise<AcceptConsentOutcome> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    return this.repository.acceptConsent(linkToken);
  }
}
