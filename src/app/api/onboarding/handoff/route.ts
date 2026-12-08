import { handoffLinkHandler } from "@terramoda/features/identity-verification/server";

export async function GET(request: Request) {
  return handoffLinkHandler(request);
}
