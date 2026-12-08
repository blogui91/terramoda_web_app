"use client";

import { QRCodeSVG } from "qrcode.react";
import { useHandoffLink } from "../hooks/use-handoff-link";
import { useOnboardingWatch } from "../hooks/use-onboarding-watch";

// Escritorio: ID y selfie salen mejor con la cámara del teléfono. Mostramos la liga
// del correo como QR y esperamos aquí; cuando el teléfono termina, el hook de
// vigilancia manda a /onboarding y se muestra el paso siguiente.
export function DesktopHandoff({
  onContinueHere,
}: {
  onContinueHere: () => void;
}) {
  const link = useHandoffLink();
  const watch = useOnboardingWatch();

  return (
    <section className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Continúa en tu teléfono</h1>
      <p>
        Para verificar tu identidad necesitas tomar fotos de tu identificación y
        una selfie. Escanea este código con la cámara de tu teléfono y abre el
        enlace en Chrome (Android) o Safari (iPhone).
      </p>

      {link.status === "ready" && (
        <div className="inline-block rounded-md bg-white p-3">
          <QRCodeSVG
            value={link.url}
            size={224}
            level="M"
            title="Código QR para continuar en tu teléfono"
          />
        </div>
      )}
      {link.status === "loading" && <p>Generando el código…</p>}
      {link.status === "error" && (
        <p role="alert">
          No fue posible generar el código. Recarga la página e intenta de
          nuevo.
        </p>
      )}

      <p aria-live="polite">
        {watch.timedOut
          ? "La espera caducó. Recarga la página para continuar."
          : watch.verificationStatus === "temporary-error"
            ? "La verificación en tu teléfono no se completó. Vuelve a intentarlo desde allí."
            : "Esta pantalla avanzará sola cuando termines en tu teléfono."}
      </p>

      {watch.connectionLost && !watch.timedOut && (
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
    </section>
  );
}
