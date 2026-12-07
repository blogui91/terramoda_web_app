import type { LinkLookupResult } from "../../domain/link-lookup-result";

export type OnboardingState = LinkLookupResult | { readonly kind: "no-link" };
