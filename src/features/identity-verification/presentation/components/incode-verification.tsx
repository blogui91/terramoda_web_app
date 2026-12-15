"use client";

import { useEffect, useRef, useState } from "react";

import { requestVerificationSession } from "../../composition.client";
import type { VerificationSession } from "../../domain/entities/verification-session";
import { IncodeOrchestrator } from "./incode-orchestrator";

interface IncodeVerificationProps {
  // Ruta BFF que entrega la sesión de Incode (token + interviewId). El secreto
  // (API key) vive en el servidor; el navegador solo recibe el token de la sesión.
  endpoint?: string;
  // Se llama cuando el SDK avisa que el empleado terminó. NO significa "identidad
  // aprobada": el resultado lo confirma el servidor. Si lanza, se muestra un error
  // y el empleado puede reintentar el registro sin repetir la captura.
  onFinish?: (interviewId: string) => void | Promise<void>;
}

// Pide la sesión de Incode a nuestro BFF y monta el orquestador con ese token.
export function IncodeVerification({
  endpoint,
  onFinish,
}: IncodeVerificationProps) {
  const [session, setSession] = useState<VerificationSession | null>(null);
  const [sessionError, setSessionError] = useState(false);
  const [finishError, setFinishError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // En desarrollo React monta dos veces: así solo se crea una sesión por intento.
  const requestRef = useRef<{
    attempt: number;
    promise: Promise<VerificationSession>;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    const current = requestRef.current;
    const request =
      current && current.attempt === attempt
        ? current
        : { attempt, promise: requestVerificationSession(endpoint) };

    requestRef.current = request;

    request.promise
      .then((created) => {
        if (!cancelled) setSession(created);
      })
      .catch(() => {
        if (!cancelled) setSessionError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [attempt, endpoint]);

  // El orquestador ya llama a la versión más reciente de onFinish, así que aquí
  // basta una función normal: no hace falta una ref ni useCallback.
  async function registerFinish() {
    if (!session) return;

    setFinishError(false);

    try {
      await onFinish?.(session.interviewId);
    } catch {
      setFinishError(true);
    }
  }

  if (sessionError) {
    return (
      <Message>
        <p role="alert">No fue posible iniciar la verificación.</p>
        <button
          type="button"
          className="rounded-2xl bg-slate-900 px-6 py-4 text-white"
          onClick={() => {
            setSessionError(false);
            setSession(null);
            setAttempt((current) => current + 1);
          }}
        >
          Reintentar
        </button>
      </Message>
    );
  }

  if (!session) {
    return (
      <Message>
        <p>Preparando verificación…</p>
      </Message>
    );
  }

  if (finishError) {
    return (
      <Message>
        <p role="alert">
          Terminaste la verificación, pero no pudimos registrar el resultado.
        </p>
        <button
          type="button"
          className="rounded-2xl bg-slate-900 px-6 py-4 text-white"
          onClick={() => void registerFinish()}
        >
          Reintentar
        </button>
      </Message>
    );
  }

  return (
    <IncodeOrchestrator
      token={session.token}
      onFinish={() => void registerFinish()}
    />
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      {children}
    </main>
  );
}
