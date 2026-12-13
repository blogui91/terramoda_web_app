# Feature `auth`

Inicio de sesión, MFA, cambio de contraseña, cierre de sesión y la sesión de cada petición.
Todo corre en el servidor: el navegador nunca ve los tokens.

## El recorrido de un login

Sigue estos archivos en orden y verás las cuatro capas:

| # | Capa | Archivo | Qué hace |
|---|---|---|---|
| 1 | app | `src/app/(public)/login/page.tsx` | Pinta `LoginForm`, importado desde `client.ts`. |
| 2 | presentation | `presentation/components/login-form.tsx` | Formulario con `useActionState`; envía a la action. |
| 3 | presentation | `presentation/actions/login.action.ts` | Valida con `schemas/login.schema.ts`, pide el caso de uso a `composition.ts` y redirige según el resultado. |
| 4 | composición | `composition.ts` | `createLoginUseCase()` decide qué adaptadores usar. Es el único lugar que conoce las clases concretas. |
| 5 | application | `application/use-cases/login.use-case.ts` | La regla: pide el dispositivo, llama al repositorio y guarda la sesión, el reto MFA o la sesión de cambio de contraseña. |
| 6 | application | `application/ports/auth.repository.ts` | El contrato: qué necesita el caso de uso, sin decir cómo. |
| 7 | infrastructure | `infrastructure/ecomoda/ecomoda-auth.repository.ts` | El cómo: HTTP a Ecomoda, valida la respuesta con `ecomoda.schemas.ts` y la traduce con `ecomoda.mapper.ts`. |
| 8 | domain | `domain/login-result.ts`, `domain/session.ts` | Los tipos del negocio que viajan entre capas. |

Regla de dependencias: `domain` no importa nada; `application` solo importa `domain`;
`infrastructure` implementa los puertos; `presentation` llega a los casos de uso solo por `composition.ts`.

## Por qué existe esto

**`LoginResult` (domain) y `LoginOutcome` (application/dto) se parecen mucho, pero no son lo mismo.**
`LoginResult` trae la sesión con sus tokens y es lo que devuelve el repositorio. `LoginOutcome` es lo
que sale del caso de uso hacia la pantalla y **no lleva tokens**: el caso de uso los guarda en cookies
`HttpOnly` y solo dice qué pasó. No los unifiques: si la action recibiera `LoginResult`, los tokens
podrían terminar en la respuesta al navegador. Lo mismo aplica a `mfa-outcome` y `change-password-outcome`.

**`SingleFlightAuthRepository` envuelve a `EcomodaAuthRepository`.** Implementa el mismo puerto
(patrón decorador) y solo cambia `refresh()`: si llegan varias peticiones a la vez con el mismo
refresh token, hace una sola llamada a Ecomoda y comparte el resultado 10 s. Así, si el backend
rota el refresh token (lo acepta una sola vez), las demás peticiones no fallan por llegar con un
token ya usado. Se usa solo en `createResolveSessionUseCase()`, que es el que corre en cada
petición. Ojo: el registro vive en la memoria del proceso; con varias instancias no se comparte.

**Hay tres archivos de entrada.** `server.ts` exporta lo que solo puede correr en el servidor
(proxy, `getCurrentUser`); `client.ts`, los componentes que usan las páginas; `composition.ts`
arma los casos de uso y no se importa desde fuera del feature. La separación la exige Next:
mezclar código de servidor y de cliente en una sola entrada rompe el build.

**`AuthRepositoryError` significa "el backend no respondió como esperábamos".** Las actions lo
convierten en `{ kind: "unavailable" }` y registran solo el nombre y el mensaje, nunca la causa,
porque puede contener datos sensibles.

## Agregar un caso de uso

1. Si necesita algo nuevo del backend, agrega el método a `auth.repository.ts` y a
   `ecomoda-auth.repository.ts` (y a `single-flight-auth.repository.ts`, que delega).
2. Crea `application/use-cases/<accion>.use-case.ts` con su `<accion>.use-case.test.ts`.
3. Agrega `create<Accion>UseCase()` en `composition.ts`.
4. Llámalo desde una action en `presentation/actions/<accion>.action.ts`.

Los nombres siguen la regla de `AGENTS.md`.
