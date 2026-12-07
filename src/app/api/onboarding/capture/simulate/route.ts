import { simulateCaptureHandler } from "@terramoda/features/onboarding/server";

// Solo desarrollo: responde 404 salvo con IDENTITY_PROVIDER=fake fuera de producción.
export async function POST(request: Request) {
  return simulateCaptureHandler(request);
}
