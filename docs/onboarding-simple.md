# Onboarding (versión simple)

Rama `simple-onboarding`. La versión con arquitectura hexagonal completa está en `master`.

## Idea en una frase

El navegador **nunca** conoce el token de la liga ni habla con Core. El token vive en una cookie `HttpOnly`; solo nuestro servidor Next la lee y llama a Core.

## Flujo

```
Correo ──► /onboarding/<token>         [token]/route.ts
            1. Core valida la liga
            2. guarda cookie HttpOnly tm_onboarding
            3. redirige a /onboarding
                 │
                 ▼
           /onboarding                  page.tsx  (pregunta a Core el paso)
             ├─ consent ──────────► /onboarding/consent   (server action)
             ├─ capture ──────────► /onboarding/capture   (Incode / QR / aviso)
             ├─ provide_missing_data ► /onboarding/data    (server action)
             └─ login ────────────► /login?notice=onboarding-completed

Liga mala → /onboarding/invalid-link · vencida → /expired-link · Core caído → /unavailable
```

Cada pantalla empieza con `requireStep("...")`: si al empleado no le toca esa pantalla, lo manda a la que sí. Por eso **no hay estado del flujo en el navegador**.

## Mapa de archivos

Todo está en `src/features/onboarding/` salvo las páginas (`src/app/`).

| Archivo | Qué hace |
| --- | --- |
| `server/core.ts` | **Único** archivo que habla con Core. Valida respuestas con zod y traduce nombres (`interview_id` / `interviewId`, campos del formulario ↔ Core). Nunca lanza error: devuelve `{ ok, ... }`; `status 0` = Core caído |
| `server/link-cookie.ts` | Leer / borrar la cookie del token y sus opciones (HttpOnly, SameSite=Lax, 2 h, `__Host-` y Secure en producción) |
| `server/session.ts` | `loadSession` (cookie → Core), `requireStep`, `pathForStep` y la lista de destinos fijos (`PATHS`) |
| `server/http.ts` | `isSameOrigin` (verificación de origen en los POST) y respuestas JSON sin caché |
| `server/capture-provider.ts` | `IDENTITY_PROVIDER=fake` (simulador, prohibido en producción) o `incode` |
| `actions.ts` | Server actions: aceptar consentimiento y crear la cuenta (datos adicionales) |
| `schemas/additional-data.schema.ts` | Validación zod del formulario (se repite en la server action) |
| `hooks/use-onboarding.ts` | React Query: llamadas a `/api/onboarding/*` (sesión de captura, finalizar, simular, sondeo) |
| `hooks/use-capture-environment.ts`, `lib/capture-environment.ts` | Detectan teléfono / escritorio / visor de otra app |
| `components/consent-screen.tsx` | Pantalla de consentimiento |
| `components/capture-gate.tsx` | Elige: captura aquí, QR de escritorio o aviso de visor |
| `components/incode-capture.tsx` | Captura con el SDK real de Incode |
| `components/fake-capture.tsx` | Captura falsa (solo desarrollo) |
| `components/desktop-handoff.tsx` + `handoff-qr.tsx` | QR (dibujado en el servidor) y sondeo cada 3 s |
| `components/in-app-browser-notice.tsx` | Aviso: abrir en Chrome o Safari |
| `components/additional-data-form.tsx` | Formulario de datos y contraseña |
| `components/link-notice.tsx` | Texto de liga inválida / vencida / no disponible |
| `components/onboarding-providers.tsx` | `QueryClientProvider` |

Páginas y rutas (`src/app/`):

| Ruta | Archivo |
| --- | --- |
| `/onboarding/<token>` | `(public)/onboarding/[token]/route.ts` |
| `/onboarding` | `(public)/onboarding/page.tsx` |
| `/onboarding/consent`, `/capture`, `/data` | `…/consent/page.tsx`, `capture/page.tsx`, `data/page.tsx` |
| `/onboarding/invalid-link`, `/expired-link`, `/unavailable` | carpetas **estáticas** (si faltan, caen en `[token]` y hay bucle) |
| `POST /api/onboarding/capture/session` | pide a Core la sesión del SDK; responde solo `{ token, interviewId }` |
| `POST /api/onboarding/capture/finish` | avisa a Core que el SDK terminó |
| `POST /api/onboarding/capture/simulate` | solo desarrollo |
| `GET /api/onboarding/state` | paso actual (para el sondeo de escritorio) |

## Seguridad

- El token de la liga y el access token no llegan a JavaScript del navegador: cookie `HttpOnly`, y el QR se dibuja en el servidor.
- Solo el servidor habla con Core y con Incode (`server-only` en `core.ts`).
- Redirecciones solo a destinos fijos (`PATHS`).
- Los POST de `/api/onboarding/*` verifican el origen; las server actions lo hace Next.
- Falta la CSP.

## Cambiar los campos (son hipotéticos)

1. `schemas/additional-data.schema.ts`
2. Arreglos `PERSONAL_FIELDS` / `ADDRESS_FIELDS` en `additional-data-form.tsx`
3. `completeOnboarding` y `FORM_FIELD_BY_CORE_NAME` en `server/core.ts`

## Si el Core real es distinto

Se toca **solo** `server/core.ts`: rutas (`API`, `/biometrics/session`), nombres de campos (`interviewId`, `onboardingUrl`) y, si exige login, cómo se manda la autorización.

## Probar en local

Simuladores en `ecomoda/` (`node scripts/dev.mjs`): Core `:4020`, auth `:4010`. Ligas: `demo-valid-001`, `demo-valid-002`, `demo-expired-001`. Reinicio: `POST http://127.0.0.1:4020/__dev/reset`. Variables en `.env.local`: `TERRAMODA_CORE_URL`, `ONBOARDING_APP_URL` (origen público de esta app, lo usa el QR), `IDENTITY_PROVIDER=fake`.
