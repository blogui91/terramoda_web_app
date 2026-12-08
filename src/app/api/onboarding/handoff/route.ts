import { handoffLinkHandler } from "@terramoda/features/onboarding/server";

export async function GET(request: Request) {
  return handoffLinkHandler(request);
}
