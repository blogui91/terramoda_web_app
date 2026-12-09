import { ConsentScreen } from "@terramoda/features/onboarding/components/consent-screen";
import { requireStep } from "@terramoda/features/onboarding/server/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Aviso de privacidad" };

export default async function ConsentPage() {
  // Si a este empleado no le toca el consentimiento, requireStep lo redirige.
  const session = await requireStep("consent");

  return (
    <ConsentScreen
      organizationName={session.organizationName}
      employeeNumber={session.employeeNumber}
    />
  );
}
