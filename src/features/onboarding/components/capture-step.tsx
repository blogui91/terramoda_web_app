"use client";

import { IncodeFlow } from "@terramoda/features/identity-verification/client";
import { useCallback, useState } from "react";
import { useFinishCapture, useStartCapture } from "../hooks/use-onboarding";
import type { CaptureSession } from "../services/onboarding.service";

let sdkReady: Promise<void> | null = null;

// Inicializa el SDK de Incode (una sola vez) y le entrega la sesión que dio el backend.
async function activateIncode(sdkToken: string) {
  const apiURL = process.env.NEXT_PUBLIC_INCODE_API_URL;

  if (!apiURL) throw new Error("Falta NEXT_PUBLIC_INCODE_API_URL");

  sdkReady ??= import("@incodetech/core").then(({ setup }) =>
    setup({ apiURL }),
  );
  await sdkReady;

  const { initializeSession } = await import("@incodetech/core/session");

  await initializeSession({ token: sdkToken });
}

export function CaptureStep({ token }: { token: string }) {
  const start = useStartCapture(token);
  const finish = useFinishCapture(token);
  const [session, setSession] = useState<CaptureSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleStart() {
    setError(null);

    try {
      const newSession = await start.mutateAsync();

      await activateIncode(newSession.sdk_session_token);
      setSession(newSession);
    } catch {
      setError("No fue posible iniciar la verificación. Intenta de nuevo.");
    }
  }

  // Deben conservar su identidad entre renders: si cambian, IncodeFlow se vuelve a montar.
  const interviewId = session?.interview_id;
  const { mutate: finishMutate } = finish;
  const handleFinish = useCallback(() => {
    if (interviewId) finishMutate(interviewId);
  }, [interviewId, finishMutate]);
  const handleError = useCallback(() => {
    setSession(null);
    setError("Ocurrió un error durante la verificación.");
  }, []);

  if (session && finish.isPending) {
    return <p className="p-6">Confirmando tu verificación…</p>;
  }

  if (session && !finish.isError) {
    return (
      <IncodeFlow
        token={session.sdk_session_token}
        onFinish={handleFinish}
        onError={handleError}
      />
    );
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Verificación de identidad</h1>
      <p>
        Ten a la mano tu identificación oficial y asegúrate de contar con una
        cámara.
      </p>
      {finish.isError && (
        <p role="alert">No fue posible registrar tu verificación.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        type="button"
        onClick={handleStart}
        disabled={start.isPending}
        className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
      >
        {start.isPending ? "Preparando…" : "Iniciar verificación"}
      </button>
    </main>
  );
}
