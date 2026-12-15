"use client";

import { useState } from "react";

import { requestVerificationSession } from "../../composition.client";
import type { VerificationSession } from "../../domain/entities/verification-session";
import { IncodeOrchestrator } from "./incode-orchestrator";

interface IncodeVerificationProps {
  // Ruta BFF que entrega la sesión de Incode (token + vencimiento). El secreto
  // (API key) vive en el servidor; el navegador solo recibe el token de la sesión.
  endpoint?: string;
  // Se llama cuando el SDK avisa que el empleado terminó. NO significa "identidad
  // aprobada": el resultado lo confirma el servidor. Si lanza, se muestra un error
  // y el empleado puede reintentar el registro sin repetir la captura.
  onFinish?: () => void | Promise<void>;
}

// Muestra la bienvenida y, solo cuando el empleado pulsa "Comenzar", pide la
// sesión de Incode a nuestro BFF (aquí se canjea la liga: puede ser de un solo
// uso) y monta el orquestador con ese token.
export function IncodeVerification({
  endpoint,
  onFinish,
}: IncodeVerificationProps) {
  const [session, setSession] = useState<VerificationSession | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [sessionError, setSessionError] = useState(false);
  const [finishError, setFinishError] = useState(false);

  // Es un manejador de clic, no un efecto: React no lo ejecuta dos veces, y el
  // botón queda deshabilitado mientras la petición está en curso.
  async function startSession() {
    if (requesting) return;

    setRequesting(true);
    setSessionError(false);

    try {
      setSession(await requestVerificationSession(endpoint));
    } catch {
      setSessionError(true);
    } finally {
      setRequesting(false);
    }
  }

  async function registerFinish() {
    setFinishError(false);

    try {
      await onFinish?.();
    } catch {
      setFinishError(true);
    }
  }

  if (finishError) {
    return (
      <Message>
        <p role="alert">
          Terminaste la verificación, pero no pudimos registrar el resultado.
        </p>
        <Button onClick={() => void registerFinish()}>Reintentar</Button>
      </Message>
    );
  }

  if (session) {
    return (
      <IncodeOrchestrator
        token={session.token}
        autoStart
        onFinish={() => void registerFinish()}
      />
    );
  }

  return (
    <Message>
      <h1 className="text-2xl font-bold">Verifica tu identidad</h1>
      {sessionError && (
        <p role="alert">No fue posible iniciar la verificación.</p>
      )}
      <Button disabled={requesting} onClick={() => void startSession()}>
        {requesting
          ? "Preparando verificación…"
          : sessionError
            ? "Reintentar"
            : "Comenzar"}
      </Button>
    </Message>
  );
}

function Button({
  children,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="rounded-2xl bg-slate-900 px-6 py-4 text-white disabled:opacity-60"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      {children}
    </main>
  );
}
