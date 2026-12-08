import { onboardingStateHandler } from "@terramoda/features/onboarding/server";

export async function GET(request: Request) {
  return onboardingStateHandler(request);
}
