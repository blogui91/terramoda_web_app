# Onboarding de empleados — documento de traspaso

Estado: **PoC funcional contra el Core simulado** (`ecomoda/terramoda-core`, `:4020`). Pensado para que, cuando lleguen las URLs y credenciales reales, solo cambien adaptadores y variables de entorno.

## 1. Qué hace

1. El empleado recibe un correo/SMS con una **liga firmada y temporal**: `/onboarding/<token>`.
2. La liga **solo lee** de Core (los escáneres de correo abren ligas antes que la persona), guarda el token en una cookie HttpOnly y redirige a una URL **sin token**.
3. `/onboarding` decide a qué pantalla va según lo que diga Core (`next_step`).
4. **Captura de identidad** (`/onboarding/capture`): Incode real o simulador (ver §5).
5. **Datos adicionales** (`/onboarding/data`): formulario + contraseña. Core da de alta al usuario en Ecomoda.
6. Redirige a `/login?notice=onboarding-completed`.

Pantallas de error: `/onboarding/invalid-link`, `/onboarding/expired-link`, `/onboarding/unavailable`.

## 2. Estructura (hexagonal)

`src/features/onboarding/`

| Capa | Qué contiene |
| --- | --- |
| `domain/` | Tipos puros: sesión, resultados de captura/alta, `additional-data.ts`, `link-token.ts`. |
| `application/` | Puertos (`onboarding.repository`, `link-token.store`, `capture.simulator`), casos de uso, DTOs, error `OnboardingRepositoryError`. |
| `infrastructure/terramoda-core/` | Adaptador HTTP de Core: `*.repository.ts`, `*.http.ts`, `*.schemas.ts` (zod), `*.mapper.ts`, `*.config.ts`, simulador de captura. |
| `infrastructure/cookies/` | Cookie `tm_onboarding` (`__Host-` y Secure en producción, HttpOnly, SameSite=Lax, 2 h). |
| `infrastructure/capture/` | `getCaptureProvider()` / `isFakeCaptureEnabled()`. |
| `presentation/` | Handlers de las rutas BFF, `session/` (destinos y guardias), esquema del formulario, Server Action, componentes. |
| `composition.ts` | Construye los casos de uso. Único lugar que conoce las implementaciones. |
| `client.ts` / `server.ts` | Puntos de entrada públicos (`"use client"` / `"server-only"`). |

Rutas: `src/app/(public)/onboarding/**` (páginas) y `src/app/api/onboarding/capture/{session,finish,simulate}/route.ts` (BFF, solo POST). `/onboarding` es público en `auth-proxy.ts` (`PUBLIC_PATHS`).

`onboarding` usa `identity-verification` (el SDK de Incode); nunca al revés.

## 3. Contrato de Core que se asume (`/api/v1`)

| Endpoint | Respuestas |
| --- | --- |
| `GET onboarding/session/:token` | 200 `{employee.full_name, next_step: capture\|provide_missing_data\|login, verification_status: pending\|approved\|temporary_error\|manual_review}`; 404 desconocida; 410 vencida |
| `POST biometrics/start-session {token}` | 200 `{interview_id, sdk_session_token}`; 404; 409 ya completada; 410 |
| `POST biometrics/finish {token, interview_id}` | 200 `{next_step}`; 404; 409 conflicto; 410 |
| `POST onboarding/complete {token, email, rfc, curp, blood_type, address{…snake_case}, password}` | 200/201 `{user_id}`; 400 `missing_fields`/`invalid_fields` o `source:"ecomoda-auth"`; 409 con `field` (email/rfc/curp), `next_step:"capture"` o `source:"ecomoda-auth"`; 404; 410; 502 si Ecomoda cae |
| `POST /__dev/capture` (**fuera** de `/api/v1`, solo simulado) | resultado de captura decidido por webhook |

Ligas de demostración: `demo-valid-001`, `demo-valid-002`, `demo-expired-001`. `POST /__dev/reset` restablece el Core simulado.

Cualquier estado distinto a los listados lanza `OnboardingRepositoryError` (la UI muestra "servicio no disponible"; el log lleva solo nombre y mensaje, **nunca** el token ni la contraseña).

## 4. Datos adicionales: son hipotéticos

CURP, RFC, tipo de sangre y domicilio son **ejemplos** del escenario real (aún sin definir). Para cambiarlos, tocar en este orden:

1. `domain/additional-data.ts` (tipos, `BLOOD_TYPES`, `OnboardingField`).
2. `presentation/schemas/additional-data.schema.ts` (validación local; Core vuelve a validar).
3. `presentation/components/additional-data-form.tsx` (arreglos `PERSONAL_FIELDS` / `ADDRESS_FIELDS`).
4. `presentation/actions/complete-onboarding.action.ts` (`VALUE_FIELDS` y armado del input).
5. `infrastructure/terramoda-core/terramoda-core.mapper.ts` (`toCompletePayload`, `fieldByCoreName`).

Los tests de cada archivo fallarán señalando lo que falte.

## 5. Cómo pasar de simulado a real

| Qué cambia | Dónde |
| --- | --- |
| URL de Core | `TERRAMODA_CORE_URL` |
| Prefijo `/api/v1` | `apiPath` en `terramoda-core.http.ts` (único lugar) |
| Forma de las respuestas/errores | `terramoda-core.schemas.ts` y `terramoda-core.mapper.ts` |
| Mapeo de estados HTTP | `terramoda-core-onboarding.repository.ts` |
| Incode real | `IDENTITY_PROVIDER=incode` + `NEXT_PUBLIC_INCODE_API_URL`, `INCODE_API_KEY`, `INCODE_CONFIGURATION_ID` (ver `.env.example`) |
| Canal del correo/SMS | fuera de la web; solo debe apuntar a `/onboarding/<token>` |

`IDENTITY_PROVIDER=fake` **nunca** funciona en producción: `getCaptureProvider()` lanza error y `/api/onboarding/capture/simulate` responde 404. En el simulador el resultado lo decide el webhook de Core, no el navegador.

La página antigua `/verify-identity` y `/api/identity-verification/session` (llama a Incode `omni/start` con la API key) se conservan como **banco de pruebas del SDK** para el trabajo. Esa ruta aún no está protegida (ver §7).

## 6. Decisiones de seguridad (no revertir sin pensarlo)

- El token de la liga **nunca** llega al JavaScript del navegador: vive en cookie HttpOnly; los handlers BFF lo leen del servidor.
- Cookie `SameSite=Lax` (no Strict como las de auth): el empleado llega desde un correo y Strict no se enviaría en la cadena de redirecciones.
- El GET de la liga no modifica nada en Core.
- `encodeURIComponent(token)` en la ruta hacia Core (evita *path traversal*); `isPlausibleLinkToken` (no vacío, ≤ 512).
- Los handlers BFF exigen mismo origen (`Origin` o `Sec-Fetch-Site`); **fallan cerrados**.
- Destinos de redirección fijos: nada que venga del navegador decide a dónde se redirige.
- Mensajes de usuario fijos, nunca texto del servidor.
- Cabeceras de seguridad globales en `next.config.ts` (nosniff, DENY, Referrer-Policy, COOP, Permissions-Policy `camera=(self)`, HSTS solo en producción).
- Tras `completed` se borra la cookie de la liga. `ReadOnboardingStateUseCase` **nunca** la modifica (renderizar no permite cambiar cookies).

## 7. Pendientes y supuestos para hablar con el equipo de backend

Del contrato:
- El token va **en la ruta** del GET → queda en logs de acceso. Preferible cabecera o cuerpo.
- Falta la **IP del cliente** para limitar intentos (rate limiting).
- Códigos de error distinguibles para cada caso de `409`/`400`; hoy se infieren de `field`, `next_step` y `source`.
- Se asume que `400` con `source:"ecomoda-auth"` significa "contraseña rechazada".
- Un `423` (cuenta bloqueada) revelaría que la cuenta existe: definir qué mostrar.
- Con varias instancias: periodo de gracia de rotación y almacén compartido.

De la web:
- **CSP** (paso 44): CSP con *nonce*, primero en Report-Only, con los orígenes de Incode tomados de variable de entorno.
- `requireUser` no distingue roles: definir destinos y verificación por rol.
- Proteger `/api/identity-verification/session` (hoy sin sesión).
- Metadatos del layout raíz y `lang="es"`.
- Borrar `mock-auth/` antiguo.
- README de `identity-verification` desactualizado (menciona `@/features` y "copia esta carpeta").
- Unificar la política de contraseña con `auth` en un módulo común cuando se estabilice.
- `isAllowedServiceUrl` está duplicado entre `auth` y `onboarding`.
- Organización del empleado (aún desconocida): no se diseñó para ella.

## 8. Cómo correrlo

```powershell
# Backends (carpeta ecomoda/, fuera de git)
cd C:\Users\cesar\Herd\demos\ecomoda
npm run dev          # Ecomoda :4010 + Terramoda Core :4020

# Web
cd terramoda_web_app
npm run dev          # http://localhost:3000/onboarding/demo-valid-001
```

Verificación: `npx tsc --noEmit -p .`, `npx biome check src`, `npx vitest run`.

Flujo de prueba: abrir `/onboarding/demo-valid-001` → capturar (botones del simulador) → llenar datos → cuenta creada → login con el teléfono del empleado y la contraseña nueva. Si una liga ya se usó, `POST http://127.0.0.1:4020/__dev/reset`.

Los datos de prueba están en el Core simulado (`ecomoda/terramoda-core`), incluidos los teléfonos de los empleados de demostración.
