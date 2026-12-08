"use client";

import { type ReactNode, useState } from "react";
import { useCaptureEnvironment } from "../hooks/use-capture-environment";
import { DesktopHandoff } from "./desktop-handoff";
import { InAppBrowserNotice } from "./in-app-browser-notice";

// Decide dónde se hace la captura según el dispositivo: teléfono con navegador
// soportado -> la captura (children); escritorio -> QR y espera; visor de otra app
// -> aviso para abrir la liga en Chrome o Safari.
export function CaptureGate({ children }: { children: ReactNode }) {
  const environment = useCaptureEnvironment();
  const [captureHere, setCaptureHere] = useState(false);

  if (environment === null) return <p className="p-6">Cargando…</p>;

  if (environment === "in-app-browser") return <InAppBrowserNotice />;

  if (environment === "desktop" && !captureHere) {
    return <DesktopHandoff onContinueHere={() => setCaptureHere(true)} />;
  }

  return children;
}
