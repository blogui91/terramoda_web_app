import { openLinkHandler } from "@terramoda/features/identity-verification/server";

// Aterrizaje de la liga que recibe el empleado: /onboarding/<token>
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  return openLinkHandler(request, token);
}
