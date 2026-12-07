# Onboarding (versión simple)

Rama `simple-onboarding`. La versión con arquitectura hexagonal completa está en `master`.

## Flujo

`/onboarding/<token>` (la liga del correo) → la página lee el token de la URL → `OnboardingFlow` consulta al backend en qué paso va el empleado:

1. `capture` → `CaptureStep`: pide la sesión de Incode al backend, inicializa el SDK y monta el flujo de captura. Al terminar avisa al backend y vuelve a consultar el paso.
2. `provide_missing_data` → `AdditionalDataForm`: formulario con react-hook-form + zod. Al enviar crea la cuenta y manda a `/login?notice=onboarding-completed`.
3. `login` → redirige al login.

Liga desconocida (404), vencida (410) u otro error: `OnboardingFlow` muestra el mensaje.

## Archivos (`src/features/onboarding/`)

| Archivo | Qué hace |
| --- | --- |
| `services/onboarding.service.ts` | `fetch` a los 4 endpoints, `ApiError` y las traducciones formulario ↔ backend |
| `hooks/use-onboarding.ts` | React Query: `useOnboardingSession`, `useStartCapture`, `useFinishCapture`, `useCompleteOnboarding` |
| `schemas/additional-data.schema.ts` | Validación zod del formulario |
| `components/onboarding-flow.tsx` | Elige qué mostrar según el paso |
| `components/capture-step.tsx` | Captura con Incode |
| `components/additional-data-form.tsx` | Formulario de datos y contraseña |
| `components/onboarding-providers.tsx` | `QueryClientProvider` |

Páginas: `src/app/(public)/onboarding/layout.tsx` (CSS de Incode, providers, `noindex`) y `[token]/page.tsx`.

## Cómo llega al backend

El navegador llama a `/api/core/...` y `next.config.ts` (`rewrites`) lo reenvía a `TERRAMODA_CORE_URL/api/v1/...`. Solo están reenviados los 4 endpoints del onboarding: `onboarding/session/:token`, `biometrics/start-session`, `biometrics/finish` y `onboarding/complete`. Cualquier otra ruta responde 404. Si cambia el prefijo de la API, se cambia ahí. Tras cambiar `next.config.ts` hay que reiniciar `next dev`.

## Cambiar los campos (son hipotéticos)

1. `schemas/additional-data.schema.ts`
2. Arreglos `PERSONAL_FIELDS` / `ADDRESS_FIELDS` en `additional-data-form.tsx`
3. `buildCompletePayload` y `FORM_FIELD_BY_CORE_NAME` en `onboarding.service.ts`

## Diferencias con `master`

- El token de la liga vive en la URL y en el JavaScript del navegador (en `master` está en una cookie HttpOnly). `Referrer-Policy` y `noindex` ya están; falta la CSP.
- No hay verificación de origen ni rutas BFF: el backend decide todo.
- No hay simulador de captura: se necesita Incode real (`NEXT_PUBLIC_INCODE_API_URL`).
- Tests: solo `services/onboarding.service.test.ts`. Los demás se agregan poco a poco.
