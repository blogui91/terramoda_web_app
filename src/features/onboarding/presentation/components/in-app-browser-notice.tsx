"use client";

import { useState } from "react";
import { useHandoffLink } from "../hooks/use-handoff-link";

// El visor integrado de una app (correo, redes) no permite usar la cámara con el SDK.
// En otro navegador no existe la cookie de la liga, así que se le da la liga completa
// (la pide al BFF, igual que el QR) para abrirla en Chrome o Safari.
export function InAppBrowserNotice() {
  const link = useHandoffLink();
  const [copied, setCopied] = useState(false);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Sin permiso para copiar: el enlace queda visible para copiarlo a mano.
    }
  }

  return (
    <section className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">
        Abre este enlace en tu navegador
      </h1>
      <p>
        Estás viendo esta página dentro de otra aplicación y desde aquí no se
        puede usar la cámara. Copia el enlace y ábrelo en Chrome (Android) o
        Safari (iPhone).
      </p>

      {link.status === "ready" && (
        <>
          <input
            readOnly
            value={link.url}
            aria-label="Enlace de onboarding"
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void copy(link.url)}
            className="rounded-md bg-blue-600 px-4 py-2 text-white"
          >
            {copied ? "Enlace copiado" : "Copiar enlace"}
          </button>
        </>
      )}
      {link.status === "loading" && <p>Preparando el enlace…</p>}
      {link.status === "error" && (
        <p role="alert">
          No fue posible preparar el enlace. Abre de nuevo el correo desde tu
          navegador.
        </p>
      )}
    </section>
  );
}
