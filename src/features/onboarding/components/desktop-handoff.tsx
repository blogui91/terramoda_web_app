"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { useOnboardingSession } from "../hooks/use-onboarding";
import { onboardingLink } from "../lib/onboarding-link";

const POLL_MS = 3000;

// Escritorio: la captura de ID y selfie sale mejor con la cámara del teléfono.
// Mostramos el mismo enlace del correo como QR y esperamos aquí a que el teléfono
// termine; al cambiar el paso, OnboardingFlow muestra el siguiente formulario.
export function DesktopHandoff({
  token,
  onContinueHere,
}: {
  token: string;
  onContinueHere: () => void;
}) {
  // Mismo queryKey que OnboardingFlow: comparten caché y el intervalo vuelve a consultar.
  const session = useOnboardingSession(token, { pollMs: POLL_MS });
  const [link, setLink] = useState<string | null>(null);

  useEffect(() => {
    setLink(onboardingLink(window.location.origin, token));
  }, [token]);

  const phoneFailed = session.data?.verification_status === "temporary_error";

  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Continúa en tu teléfono</h1>
      <p>
        Para verificar tu identidad necesitas tomar fotos de tu identificación y
        una selfie. Escanea este código con la cámara de tu teléfono y abre el
        enlace en Chrome (Android) o Safari (iPhone).
      </p>

      {link && (
        <div className="inline-block rounded-md bg-white p-3">
          <QRCodeSVG
            value={link}
            size={224}
            level="M"
            title="Código QR para continuar en tu teléfono"
          />
        </div>
      )}

      <p aria-live="polite">
        {phoneFailed
          ? "La verificación en tu teléfono no se completó. Vuelve a intentarlo desde allí."
          : "Esta pantalla avanzará sola cuando termines en tu teléfono."}
      </p>

      {session.isError && (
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
