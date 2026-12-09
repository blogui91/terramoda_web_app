"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { useOnboardingState } from "../hooks/use-onboarding";

const POLL_MS = 3000;

// Escritorio: la captura de ID y selfie sale mejor con la cámara del teléfono.
// Mostramos el QR y preguntamos cada 3 s a nuestro servidor si el teléfono ya terminó.
// Cuando el paso deja de ser "capture", /onboarding nos lleva a la pantalla que sigue.
export function DesktopHandoff({
  qr,
  onContinueHere,
}: {
  qr: ReactNode;
  onContinueHere: () => void;
}) {
  const router = useRouter();
  const state = useOnboardingState(POLL_MS);
  const step = state.data?.nextStep;

  useEffect(() => {
    if (step && step !== "capture") router.replace("/onboarding");
  }, [step, router]);

  const phoneFailed = state.data?.verificationStatus === "temporary_error";

  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Continúa en tu teléfono</h1>
      <p>
        Para verificar tu identidad necesitas tomar fotos de tu identificación y
        una selfie. Escanea este código con la cámara de tu teléfono y abre el
        enlace en Chrome (Android) o Safari (iPhone).
      </p>

      {qr}

      <p aria-live="polite">
        {phoneFailed
          ? "La verificación en tu teléfono no se completó. Vuelve a intentarlo desde allí."
          : "Esta pantalla avanzará sola cuando termines en tu teléfono."}
      </p>

      {state.isError && (
        <output className="block">
          Perdimos la conexión con el servicio. Seguimos intentando…
        </output>
      )}

      <button
        type="button"
        onClick={onContinueHere}
        className="text-sm underline"
      >
        Continuar en este equipo (la calidad de la cámara puede afectar el
        resultado)
      </button>
    </main>
  );
}
