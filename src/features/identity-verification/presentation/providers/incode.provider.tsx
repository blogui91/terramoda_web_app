'use client';

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
  type ReactNode,
} from 'react';

import {
  IncodeContext,
  type IncodeStatus,
  type IncodeContextValue,
} from '../context/incode.context';

import {
  initializeIncode,
  activateIncodeSession,
} from '../../infrastructure/incode/incode.client';

interface Props {
  children: ReactNode;
  autoInitialize?: boolean;
}

export function IncodeProvider({
  children,
  autoInitialize = true,
}: Props) {
  const [status, setStatus] =
    useState<IncodeStatus>('idle');

  const [error, setError] =
    useState<string | null>(null);

  const initializationRef =
    useRef<Promise<void> | null>(null);

  const activatingRef = useRef(false);

  const initialize = useCallback((): Promise<void> => {
    if (initializationRef.current) {
      return initializationRef.current;
    }

    setStatus('initializing');
    setError(null);

    initializationRef.current = initializeIncode()
      .then(() => {
        setStatus('ready');
      })
      .catch((error) => {
        initializationRef.current = null;

        setStatus('error');

        setError(
          'No fue posible inicializar Incode'
        );

        throw error;
      });

    return initializationRef.current;
  }, []);

  const activateSession = useCallback(
    async (token: string): Promise<void> => {
      if (activatingRef.current) {
        throw new Error(
          'Incode session activation in progress'
        );
      }

      activatingRef.current = true;

      try {
        await initialize();

        setStatus('activating');
        setError(null);

        await activateIncodeSession(token);

        setStatus('active');
      } catch (error) {
        setStatus('error');

        setError(
          'No fue posible activar la sesión de Incode'
        );

        throw error;
      } finally {
        activatingRef.current = false;
      }
    },
    [initialize]
  );

  useEffect(() => {
    if (!autoInitialize) return;

    void initialize().catch(() => {
      console.error(
        '[Incode] SDK initialization failed'
      );
    });
  }, [autoInitialize, initialize]);

  const value = useMemo<IncodeContextValue>(
    () => ({
      status,
      error,
      isReady:
        status === 'ready' ||
        status === 'active',
      initialize,
      activateSession,
    }),
    [
      status,
      error,
      initialize,
      activateSession,
    ]
  );

  return (
    <IncodeContext.Provider value={value}>
      {children}
    </IncodeContext.Provider>
  );
}
