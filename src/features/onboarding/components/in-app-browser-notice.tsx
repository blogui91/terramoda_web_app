"use client";

import { useEffect, useState } from "react";
import { onboardingLink } from "../lib/onboarding-link";

// El visor integrado de una app (correo, redes) no permite usar la cámara con el SDK.
// El empleado debe abrir el mismo enlace en Chrome o Safari.
export function InAppBrowserNotice({ token }: { token: string }) {
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLink(onboardingLink(window.location.origin, token));
  }, [token]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // Sin permiso para copiar: el enlace queda visible para copiarlo a mano.
    }
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">
        Abre este enlace en tu navegador
      </h1>
      <p>
        Estás viendo esta página dentro de otra aplicación y desde aquí no se
        puede usar la cámara. Copia el enlace y ábrelo en Chrome (Android) o
        Safari (iPhone).
      </p>
      <input
        readOnly
        value={link}
        aria-label="Enlace de onboarding"
        className="w-full rounded-md border px-3 py-2 text-sm"
      />
      <button
        type="button"
        onClick={copy}
        className="rounded-md bg-blue-600 px-4 py-2 text-white"
      >
        {copied ? "Enlace copiado" : "Copiar enlace"}
      </button>
    </main>
  );
}
