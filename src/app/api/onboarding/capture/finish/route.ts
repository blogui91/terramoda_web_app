import { finishCaptureHandler } from "@terramoda/features/identity-verification/server";

export async function POST(request: Request) {
  return finishCaptureHandler(request);
}
