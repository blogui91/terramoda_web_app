'use client';

import {
  useState,
  useCallback,
  useRef,
  useEffect,
} from 'react';

import { useIncode } from '../hooks/use-incode';

import { IncodeFlow } from '../components/incode-flow';

import {
  createVerificationSession,
  type VerificationSession,
} from '../../infrastructure/api/verification.api';

type VerificationStatus =
  | 'idle'
  | 'starting'
  | 'running'
  | 'completed'
  | 'error';

export function VerificationView() {
  const {
    status: sdkStatus,
    isReady,
    error: sdkError,
    initialize,
    activateSession,
  } = useIncode();

  const [status, setStatus] =
    useState<VerificationStatus>('idle');

  const [session, setSession] =
    useState<VerificationSession | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const startingRef = useRef(false);

  const abortRef =
    useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function handleStart() {
    if (startingRef.current || !isReady) {
      return;
    }

    startingRef.current = true;

    const controller = new AbortController();

    abortRef.current = controller;

    setStatus('starting');
    setError(null);
    setSession(null);

    try {
      const newSession =
        await createVerificationSession(
          controller.signal
        );

      if (controller.signal.aborted) return;

      await activateSession(newSession.token);

      if (controller.signal.aborted) return;

      setSession(newSession);
      setStatus('running');
    } catch {
      if (controller.signal.aborted) return;

      setError(
        'No fue posible iniciar la verificación'
      );

      setStatus('error');
    } finally {
      startingRef.current = false;

      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }

  const handleFinish = useCallback(() => {
    setSession(null);
    setStatus('completed');
  }, []);

  const handleError = useCallback(() => {
    setSession(null);

    setError(
      'Ocurrió un error durante la verificación'
    );

    setStatus('error');
  }, []);

  if (status === 'running' && session) {
    return (
      <IncodeFlow
        token={session.token}
        onFinish={handleFinish}
        onError={handleError}
      />
    );
  }

  if (status === 'completed') {
    return (
      <section className="mx-auto max-w-lg space-y-4 p-6">
        <h1 className="text-2xl font-semibold">
          Proceso finalizado
        </h1>

        <p>
          Estamos pendientes de confirmar
          el resultado de tu verificación.
        </p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-lg space-y-6 p-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">
          Verificación de identidad
        </h1>

        <p>
          Ten a la mano tu identificación oficial
          y asegúrate de contar con una cámara.
        </p>
      </header>

      {sdkStatus === 'initializing' && (
        <p role="status">
          Inicializando SDK...
        </p>
      )}

      {sdkStatus === 'error' && (
        <div className="space-y-2">
          <p role="alert">
            {sdkError}
          </p>

          <button
            type="button"
            onClick={() => {
              void initialize().catch(() => {});
            }}
          >
            Reinicializar SDK
          </button>
        </div>
      )}

      {error && (
        <p role="alert">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleStart}
        disabled={
          !isReady || status === 'starting'
        }
        className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
      >
        {status === 'starting'
          ? 'Preparando verificación...'
          : 'Iniciar verificación'}
      </button>

      {process.env.NODE_ENV === 'development' && (
        <pre className="rounded-md bg-neutral-100 p-4 text-sm text-neutral-900">
          {JSON.stringify(
            {
              sdkStatus,
              verificationStatus: status,
              isReady,
            },
            null,
            2
          )}
        </pre>
      )}
    </section>
  );
}
