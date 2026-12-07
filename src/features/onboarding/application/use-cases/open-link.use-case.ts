import type { LinkLookupResult } from "../../domain/link-lookup-result";
import { isPlausibleLinkToken } from "../../domain/link-token";
import type { LinkTokenStore } from "../ports/link-token-store";
import type { OnboardingGateway } from "../ports/onboarding-gateway";

export class OpenLinkUseCase {
  constructor(
    private readonly gateway: OnboardingGateway,
    private readonly links: LinkTokenStore,
  ) {}

  async execute(linkToken: string): Promise<LinkLookupResult> {
    if (!isPlausibleLinkToken(linkToken)) return { kind: "not-found" };

    const result = await this.gateway.lookupLink(linkToken);

    if (result.kind === "valid") await this.links.save(linkToken);

    return result;
  }
}
