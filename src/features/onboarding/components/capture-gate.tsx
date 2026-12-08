"use client";

import { useState } from "react";
import { useCaptureEnvironment } from "../hooks/use-capture-environment";
import { CaptureStep } from "./capture-step";
import { DesktopHandoff } from "./desktop-handoff";
import { InAppBrowserNotice } from "./in-app-browser-notice";

// Elige dónde se hace la captura según el dispositivo:
// teléfono soportado -> SDK de Incode; escritorio -> QR; visor de otra app -> aviso.
export function CaptureGate({ token }: { token: string }) {
  const environment = useCaptureEnvironment();
  const [captureHere, setCaptureHere] = useState(false);

  if (environment === null) return <p className="p-6">Cargando…</p>;

  if (environment === "in-app-browser") {
    return <InAppBrowserNotice token={token} />;
  }

  if (environment === "desktop" && !captureHere) {
    return (
      <DesktopHandoff
        token={token}
        onContinueHere={() => setCaptureHere(true)}
      />
    );
  }

  return <CaptureStep token={token} />;
}
