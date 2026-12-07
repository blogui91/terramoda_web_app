import { finishCaptureHandler } from "@terramoda/features/onboarding/server";

export async function POST(request: Request) {
  return finishCaptureHandler(request);
}
