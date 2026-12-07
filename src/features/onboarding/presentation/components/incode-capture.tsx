"use client";

import {
  IncodeProvider,
  VerificationView,
} from "@terramoda/features/identity-verification/client";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { finishCapture } from "../../infrastructure/api/capture.api";

// Captura REAL con el SDK de Incode. La sesión del SDK se pide a nuestro BFF, que
// la obtiene de Core con la cookie de la liga.
export function IncodeCapture() {
  const router = useRouter();

  const handleFinish = useCallback(
    async (interviewId: string) => {
      await finishCapture(interviewId);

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
