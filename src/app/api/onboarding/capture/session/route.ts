import { startCaptureHandler } from "@terramoda/features/onboarding/server";

export async function POST(request: Request) {
  return startCaptureHandler(request);
}
