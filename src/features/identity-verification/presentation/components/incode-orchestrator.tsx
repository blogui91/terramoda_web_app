"use client";

import type {
  createOrchestratedFlowManager,
  LazyModuleRegistry,
  OrchestratedFlowState,
} from "@incodetech/core/flow";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import "@incodetech/web/themes/light.css";
import "@incodetech/web/base.css";
import "@incodetech/web/selfie/styles.css";
import "@incodetech/web/phone/styles.css";
import "@incodetech/web/email/styles.css";
import "@incodetech/web/id/styles.css";
import "@incodetech/web/signature/styles.css";

import { incodeConfig } from "../../infrastructure/incode/incode.config";
import { arrangeFlowModules } from "../../infrastructure/incode/incode-flow-order";

// ---------------------------------------------------------------------------
// Orquestador de Incode (Path 2 de la guía "Web SDK 2 getting started").
//
// El SDK ya no dibuja el flujo completo (<incode-flow>): nos dice QUÉ paso toca
// y nosotros decidimos CÓMO se ve el marco. Cada paso sigue siendo un web
// component de Incode (<incode-selfie>, <incode-id>, ...).
//
// Piezas:
//   1. STEPS      -> por cada paso del flujo: su etiqueta, su CSS/JS y su máquina.
//   2. manager    -> la máquina de estados del flujo (load, completeModule...).
//   3. <ModuleHost> -> monta el web component del paso actual.
// ---------------------------------------------------------------------------

type FlowManager = ReturnType<typeof createOrchestratedFlowManager>;

interface StepDefinition {
  // Etiqueta del web component que dibuja el paso.
  tag: string;
  // Registra la etiqueta (import dinámico: solo existe en el navegador).
  loadUi: () => Promise<unknown>;
  // Máquina de estados de core que ejecuta la lógica del paso.
  loadMachine: () => Promise<unknown>;
}

// Las claves son las de tu flujo en el dashboard de Incode. Si el flujo trae un
// paso que no está aquí, la pantalla lo avisa con su clave para agregarlo.
const STEPS: Record<string, StepDefinition> = {
  SELFIE: {
    tag: "incode-selfie",
    loadUi: () => import("@incodetech/web/selfie"),
    loadMachine: () =>
      import("@incodetech/core/selfie").then((module) => module.selfieMachine),
  },
  ID: {
    tag: "incode-id",
    loadUi: () => import("@incodetech/web/id"),
    loadMachine: () =>
      import("@incodetech/core/id").then((module) => module.idCaptureMachine),
  },
  PHONE: {
    tag: "incode-phone",
    loadUi: () => import("@incodetech/web/phone"),
    loadMachine: () =>
      import("@incodetech/core/phone").then((module) => module.phoneMachine),
  },
  EMAIL: {
    tag: "incode-email",
    loadUi: () => import("@incodetech/web/email"),
    loadMachine: () =>
      import("@incodetech/core/email").then((module) => module.emailMachine),
  },
  SIGNATURE: {
    tag: "incode-signature",
    loadUi: () => import("@incodetech/web/signature"),
    loadMachine: () =>
      import("@incodetech/core/signature").then(
        (module) => module.signatureMachine,
      ),
  },
};

// Las máquinas se cargan solo cuando el flujo llega a ese paso.
const LAZY_MODULES = Object.fromEntries(
  Object.entries(STEPS).map(([key, step]) => [key, step.loadMachine]),
) as LazyModuleRegistry;

type FinishedState = Extract<OrchestratedFlowState, { status: "finished" }>;

interface IncodeOrchestratorProps {
  // Token de la sesión de Incode (el que devuelve /omni/start).
  token: string;
  // Pide el flujo a Incode en cuanto la sesión está activa, sin pantalla de
  // bienvenida ni botón "Comenzar" (quien lo monta ya mostró la suya).
  autoStart?: boolean;
  onFinish?: (finishStatus: FinishedState["finishStatus"]) => void;
}

export function IncodeOrchestrator({
  token,
  autoStart = false,
  onFinish,
}: IncodeOrchestratorProps) {
  const [manager, setManager] = useState<FlowManager | null>(null);
  const [state, setState] = useState<OrchestratedFlowState | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);

  // La activación de la sesión se hace una sola vez por token: React en
  // desarrollo monta dos veces y una segunda activación fallaría.
  const setupRef = useRef<{ token: string; promise: Promise<void> } | null>(
    null,
  );

  // Siempre la versión más reciente de onFinish, sin reiniciar el flujo.
  const notifyFinish = useEffectEvent((status: FinishedState["finishStatus"]) =>
    onFinish?.(status),
  );

  useEffect(() => {
    let disposed = false;
    let created: FlowManager | null = null;
    let unsubscribe: (() => void) | undefined;

    async function start() {
      if (!incodeConfig.apiURL) {
        throw new Error("Falta NEXT_PUBLIC_INCODE_API_URL");
      }
      const apiURL = incodeConfig.apiURL;

      const previous = setupRef.current;
      const activation =
        previous && previous.token === token
          ? previous
          : {
              token,
              // setup() de @incodetech/web = setup de core + activar sesión + idioma.
              promise: import("@incodetech/web").then(({ setup }) =>
                setup({
                  apiURL,
                  token,
                  i18n: { lang: incodeConfig.language },
                  flow: false,
                }),
              ),
            };

      setupRef.current = activation;
      await activation.promise;

      const { createOrchestratedFlowManager, getFlow } = await import(
        "@incodetech/core/flow"
      );

      if (disposed) return;

      created = createOrchestratedFlowManager({
        lazyModules: LAZY_MODULES,
        // El flujo viene del dashboard de Incode; aquí decidimos el orden y qué
        // pasos se ocultan (ver incode-flow-order.ts).
        getFlow: async (signal) => {
          const flow = await getFlow(signal);

          return {
            ...flow,
            flowModules: arrangeFlowModules(flow.flowModules),
          };
        },
      });
      unsubscribe = created.subscribe(setState);
      setState(created.getState());
      setManager(created);
    }

    start().catch((error: unknown) => {
      if (!disposed) {
        setSetupError(
          error instanceof Error ? error.message : "No fue posible iniciar",
        );
      }
    });

    return () => {
      disposed = true;
      unsubscribe?.();
      created?.stop();
      setManager(null);
      setState(null);
    };
  }, [token]);

  const finishedStatus =
    state?.status === "finished" ? state.finishStatus : null;

  useEffect(() => {
    if (finishedStatus) {
      notifyFinish(finishedStatus);
    }
  }, [finishedStatus]);

  const status = state?.status;

  useEffect(() => {
    if (autoStart && manager && status === "idle") manager.load();
  }, [autoStart, manager, status]);

  if (setupError) {
    return (
      <Screen>
        <p role="alert">No fue posible iniciar Incode: {setupError}</p>
      </Screen>
    );
  }

  if (!manager || !state) {
    return (
      <Screen>
        <p>Preparando verificación…</p>
      </Screen>
    );
  }

  switch (state.status) {
    case "idle":
      // Con autoStart el efecto de arriba ya está pidiendo el flujo.
      if (autoStart) {
        return (
          <Screen>
            <p>Preparando verificación…</p>
          </Screen>
        );
      }

      // Aquí va tu pantalla de bienvenida. load() pide el flujo a Incode.
      return (
        <Screen>
          <h1 className="text-2xl font-bold">Verifica tu identidad</h1>
          <button
            type="button"
            className="rounded-2xl bg-slate-900 px-6 py-4 text-white"
            onClick={() => manager.load()}
          >
            Comenzar
          </button>
        </Screen>
      );

    case "loading":
    case "completing":
      return (
        <Screen>
          <p>
            {state.status === "loading"
              ? "Cargando tu flujo…"
              : "Procesando tu verificación…"}
          </p>
        </Screen>
      );

    case "error":
      return (
        <Screen>
          <p role="alert">
            {state.error ?? "Ocurrió un error en la verificación."}
          </p>
          {state.moduleErrorCode && (
            <p className="text-sm">Código: {state.moduleErrorCode}</p>
          )}
          <button
            type="button"
            className="rounded-2xl bg-slate-900 px-6 py-4 text-white"
            onClick={() => manager.reset()}
          >
            Reintentar
          </button>
        </Screen>
      );

    case "finished":
      // El resultado definitivo lo confirma el backend, no este estado.
      return (
        <Screen>
          <h1 className="text-2xl font-bold">Verificación enviada</h1>
          <p>Estamos procesando tu verificación.</p>
        </Screen>
      );

    case "ready": {
      const step = state.currentStep ? STEPS[state.currentStep] : undefined;

      if (!step) {
        return (
          <Screen>
            <p role="alert">
              Paso no soportado en el orquestador:{" "}
              <strong>{state.currentStep ?? "(ninguno)"}</strong>
            </p>
            <p className="text-sm">
              Pasos del flujo: {state.steps.join(" → ")}. Agrega el paso a STEPS
              en incode-orchestrator.tsx.
            </p>
          </Screen>
        );
      }

      return (
        <ModuleHost
          // Un módulo nuevo por paso, como hace el flujo oficial.
          key={`${state.currentStep}-${state.currentStepIndex}`}
          step={step}
          config={state.config}
          onFinish={(output) => manager.completeModule(output)}
          onError={(message) => manager.errorModule(message)}
        />
      );
    }
  }
}

type ModuleElement = HTMLElement & {
  config: unknown;
  onFinish: (output?: unknown) => void;
  onError: (error?: string, errorCode?: number) => void;
};

interface ModuleHostProps {
  step: StepDefinition;
  config: unknown;
  onFinish: (output?: unknown) => void;
  onError: (message?: string) => void;
}

// Monta el web component de un paso y le conecta config y callbacks. Se hace
// con propiedades (no con atributos de JSX) porque son objetos y funciones.
function ModuleHost({ step, config, onFinish, onError }: ModuleHostProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Siempre las versiones más recientes de los callbacks, sin remontar el paso.
  const handleFinish = useEffectEvent(onFinish);
  const handleError = useEffectEvent(onError);

  useEffect(() => {
    let disposed = false;
    let element: ModuleElement | undefined;

    async function mount() {
      await step.loadUi();
      await customElements.whenDefined(step.tag);

      if (disposed || !containerRef.current) return;

      element = document.createElement(step.tag) as ModuleElement;
      element.config = config;
      element.onFinish = (output) => {
        if (!disposed) handleFinish(output);
      };
      element.onError = (message) => {
        if (!disposed) handleError(message);
      };
      element.style.display = "block";
      element.style.width = "100%";
      element.style.height = "100%";

      containerRef.current.appendChild(element);
    }

    mount().catch(() => {
      if (!disposed) handleError("Failed to mount Incode module");
    });

    return () => {
      disposed = true;
      element?.remove();
    };
  }, [step, config]);

  return <div ref={containerRef} className="min-h-dvh h-screen w-full" />;
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh h-screen flex-1 max-w-md flex-col justify-center gap-4 px-6">
      {children}
    </main>
  );
}
