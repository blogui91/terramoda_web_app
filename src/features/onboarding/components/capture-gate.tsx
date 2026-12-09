"use client";

import { type ReactNode, useState } from "react";
import { useCaptureEnvironment } from "../hooks/use-capture-environment";
import { DesktopHandoff } from "./desktop-handoff";
import { FakeCapture } from "./fake-capture";
import { InAppBrowserNotice } from "./in-app-browser-notice";
import { IncodeCapture } from "./incode-capture";

// Elige dónde se hace la captura según el dispositivo:
//   teléfono con Chrome/Safari -> captura aquí
//   escritorio                 -> QR para seguir en el teléfono (o "continuar aquí")
//   visor de otra app          -> aviso para abrir en Chrome/Safari
// provider "fake" = simulador de desarrollo; "incode" = el SDK real.
export function CaptureGate({
  provider,
  qr,
}: {
  provider: "fake" | "incode";
  qr: ReactNode; // QR ya dibujado por el servidor
}) {
  const environment = useCaptureEnvironment();
  const [captureHere, setCaptureHere] = useState(false);

  if (environment === null) return <p className="p-6">Cargando…</p>;

  if (environment === "in-app-browser") return <InAppBrowserNotice />;

  if (environment === "desktop" && !captureHere) {
    return (
      <DesktopHandoff qr={qr} onContinueHere={() => setCaptureHere(true)} />
    );
  }

  return provider === "fake" ? <FakeCapture /> : <IncodeCapture />;
}
