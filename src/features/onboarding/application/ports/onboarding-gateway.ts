import type { LinkLookupResult } from "../../domain/link-lookup-result";

export interface OnboardingGateway {
  lookupLink(linkToken: string): Promise<LinkLookupResult>;
}
