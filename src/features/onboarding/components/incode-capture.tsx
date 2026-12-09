"use client";

import { IncodeFlow } from "@terramoda/features/identity-verification/presentation/components/incode-flow";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import {
  ApiError,
  useFinishCapture,
  useStartCapture,
} from "../hooks/use-onboarding";

let sdkReady: Promise<void> | null = null;

// Inicializa el SDK de Incode (una sola vez) y le entrega la sesión que dio el servidor.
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

// Captura real:
//   1. pedimos la sesión a NUESTRO servidor (él la obtiene de Core con la cookie),
//   2. el SDK de Incode toma las fotos,
//   3. en onFinish avisamos a nuestro servidor (y él a Core) y volvemos a /onboarding.
export function IncodeCapture() {
  const router = useRouter();
  const start = useStartCapture();
  const finish = useFinishCapture();
  const [session, setSession] = useState<{
    token: string;
    interviewId: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleStart() {
    setError(null);

    try {
      const newSession = await start.mutateAsync();

      await activateIncode(newSession.token);
      setSession(newSession);
    } catch (e) {
      // 404/409/410: la liga cambió; /onboarding decide a dónde ir.
      if (e instanceof ApiError && [404, 409, 410].includes(e.status)) {
        return router.replace("/onboarding");
      }

      setError("No fue posible iniciar la verificación. Intenta de nuevo.");
    }
  }

  // Deben conservar su identidad entre renders: si cambian, IncodeFlow se vuelve a montar.
  const interviewId = session?.interviewId;
  const { mutate: finishMutate } = finish;
  const handleFinish = useCallback(() => {
    if (interviewId) {
      finishMutate(interviewId, {
        onSuccess: () => router.replace("/onboarding"),
      });
    }
  }, [interviewId, finishMutate, router]);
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
        token={session.token}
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
