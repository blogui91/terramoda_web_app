import type { LinkLookupResult } from "../../domain/link-lookup-result";
import { isPlausibleLinkToken } from "../../domain/link-token";
import type { LinkTokenStore } from "../ports/link-token.store";
import type { OnboardingRepository } from "../ports/onboarding.repository";

export class OpenLinkUseCase {
  constructor(
    private readonly repository: OnboardingRepository,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(linkToken: string): Promise<LinkLookupResult> {
    if (!isPlausibleLinkToken(linkToken)) return { kind: "not-found" };

    const result = await this.repository.lookupLink(linkToken);

    if (result.kind === "valid") await this.links.save(linkToken);

    return result;
  }
}
