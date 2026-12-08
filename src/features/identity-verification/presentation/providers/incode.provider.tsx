"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createVerificationServices } from "../../composition.client";
import {
  IncodeContext,
  type IncodeContextValue,
  type IncodeStatus,
} from "../context/incode.context";

interface Props {
  children: ReactNode;
  autoInitialize?: boolean;
  endpoint?: string;
}

export function IncodeProvider({
  children,
  autoInitialize = true,
  endpoint,
}: Props) {
  const services = useMemo(
    () => createVerificationServices(endpoint),
    [endpoint],
  );

  const [status, setStatus] = useState<IncodeStatus>("idle");

  const [error, setError] = useState<string | null>(null);

  const initializationRef = useRef<Promise<void> | null>(null);

  const activatingRef = useRef(false);

  const initialize = useCallback((): Promise<void> => {
    if (initializationRef.current) {
      return initializationRef.current;
    }

    setStatus("initializing");
    setError(null);

    initializationRef.current = services
      .initialize()
      .then(() => {
        setStatus("ready");
      })
      .catch((error) => {
        initializationRef.current = null;

        setStatus("error");

        setError("No fue posible inicializar Incode");

        throw error;
      });

    return initializationRef.current;
  }, [services]);

  const activateSession = useCallback(
    async (token: string): Promise<void> => {
      if (activatingRef.current) {
        throw new Error("Incode session activation in progress");
      }

      activatingRef.current = true;

      try {
        await initialize();

        setStatus("activating");
        setError(null);

        await services.activateSession(token);

        setStatus("active");
      } catch (error) {
        setStatus("error");

        setError("No fue posible activar la sesión de Incode");

        throw error;
      } finally {
        activatingRef.current = false;
      }
    },
    [initialize, services],
  );

  useEffect(() => {
    if (!autoInitialize) return;

    void initialize().catch(() => {
      console.error("[Incode] SDK initialization failed");
    });
  }, [autoInitialize, initialize]);

  const value = useMemo<IncodeContextValue>(
    () => ({
      status,
      error,
      isReady: status === "ready" || status === "active",
      initialize,
      createSession: services.createSession,
      activateSession,
    }),
    [status, error, initialize, activateSession, services],
  );

  return (
    <IncodeContext.Provider value={value}>{children}</IncodeContext.Provider>
  );
}
