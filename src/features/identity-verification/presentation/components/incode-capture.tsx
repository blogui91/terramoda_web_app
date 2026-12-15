"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { createCaptureServices } from "../../composition.client";
import { IncodeVerification } from "./incode-verification";

// Captura REAL con el SDK de Incode. La sesión del SDK se pide a nuestro BFF, que
// la obtiene de Core con la cookie de la liga. Al terminar se avisa a Core y
// /onboarding decide el paso siguiente.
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
    <IncodeVerification
      endpoint="/api/onboarding/capture/session"
      onFinish={handleFinish}
    />
  );
}
