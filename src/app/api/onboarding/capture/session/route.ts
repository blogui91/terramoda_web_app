import { startCaptureHandler } from "@terramoda/features/identity-verification/server";

export async function POST(request: Request) {
  return startCaptureHandler(request);
}
