# Identity verification — Incode Web SDK 2

Alta de un empleado contra Terramoda Core, con la captura biométrica de Incode.

## El recorrido

```
liga /onboarding/<token>
  → /onboarding/consent   aviso de privacidad (Core guarda la aceptación)
  → /onboarding/capture   flujo de Incode (selfie, ID, teléfono, correo, firma)
  → /onboarding/data      datos adicionales; al enviarlos termina el proceso
```

Core decide en qué paso va el empleado (`next_step`). Cada pantalla vuelve a preguntárselo
(`requireOnboardingStep`), así que no se puede saltar un paso escribiendo la URL.

## El flujo de Incode (orquestador)

No usamos `<incode-flow>`. `IncodeOrchestrator` crea el manager del SDK
(`createOrchestratedFlowManager`) y monta el web component de cada paso. Así controlamos el
marco (pantallas, orden, qué pasos se muestran) y Incode solo dibuja la captura.

- `IncodeVerification` muestra la bienvenida y, al pulsar "Comenzar", pide la sesión a una ruta BFF (token + vencimiento; aquí se canjea la liga, que puede ser de un solo uso) y monta el orquestador con `autoStart`.
  La API key de Incode nunca sale del servidor.
- `IncodeCapture` es `IncodeVerification` apuntando a `/api/onboarding/capture/session`; al terminar
  avisa a Core (`/api/onboarding/capture/finish`) y redirige a `/onboarding`.
- `incode-orchestrator.tsx`: `STEPS` dice qué web component y qué máquina de core usa cada paso.
  Un paso que el flujo traiga y no esté en `STEPS` hace fallar el manager con
  "No registered module found for X": agrégalo ahí (y su CSS).
- `infrastructure/incode/incode-flow-order.ts`: `STEP_ORDER` (el orden que mostramos) y
  `HIDDEN_STEPS` (pasos del flujo que no mostramos, p. ej. `COMBINED_CONSENT`, porque lo cubre
  nuestra pantalla de consentimiento). El flujo viene del dashboard de Incode; esto lo reacomoda.
- `onFinish` del SDK no significa identidad aprobada: el servidor confirma el resultado.

Página de prueba: `/onboarding/orquestador` (solo fuera de producción) usa el token de una sesión
creada a mano, en `INCODE_SESSION_TOKEN`.

`/verify-identity` es una página de desarrollo que usa `IncodeVerification` con la ruta
`/api/identity-verification/session` (solo `NODE_ENV=development`).

## Capas

domain (entidades), application (puertos y casos de uso), infrastructure (adaptadores),
presentation (React), composition (inyección de dependencias).

Entradas:
- `client.ts`: componentes de React (captura, QR, formulario, orquestador).
- `server.ts`: handlers de las rutas `/api/onboarding/*` y las guardas de paso.
- `composition.client.ts`: llamadas del navegador a las rutas BFF (sesión, cierre de captura, sondeo del avance).
- `composition.server.ts`: casos de uso del servidor (Core, cookies, origen de la app) y si el simulador de captura está habilitado.

Las URLs públicas siguen siendo `/onboarding/<token>`: son el contrato de la liga que llega por correo.

## Configuración

Variables (ver `.env.example`): `TERRAMODA_CORE_URL`, `ONBOARDING_APP_URL`, `IDENTITY_PROVIDER`
(`fake` solo en desarrollo), `NEXT_PUBLIC_INCODE_API_URL`, y para `/verify-identity`
`INCODE_API_KEY` e `INCODE_CONFIGURATION_ID`. Usa solo QA y datos autorizados; no guardes tokens
ni biometría en logs.
