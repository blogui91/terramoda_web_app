"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { createCaptureServices } from "../../composition.client";
import { IncodeProvider } from "../providers/incode.provider";
import { VerificationView } from "../views/verification.view";

// Captura REAL con el SDK de Incode. La sesión del SDK se pide a nuestro BFF, que
// la obtiene de Core con la cookie de la liga.
export function IncodeCapture() {
  const router = useRouter();

  const handleFinish = useCallback(
    async (interviewId: string) => {
      await createCaptureServices().finish(interviewId);

      router.replace("/onboarding");
    },
    [router],
  );

  return (
    <IncodeProvider endpoint="/api/onboarding/capture/session">
      <VerificationView onFinish={handleFinish} />
    </IncodeProvider>
  );
}
