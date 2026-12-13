# Contexto para IA local (fichas para teclear)

Pensado para modelos locales de 2B a 12B en CPU. Cada ficha cabe en ~250 palabras
para poder teclearla una sola vez como mensaje de sistema. No pegues código aquí:
por tarea pega solo el archivo con el que trabajas.

## Cómo usarlas

1. Teclea la FICHA 0 (reglas) y la del feature con el que trabajas. No metas las 3 a la vez
   en un modelo de 2B; con 8B o 12B caben 2.
2. Guárdalas como mensaje de sistema (Ollama: `Modelfile` con `SYSTEM """..."""` y
   `PARAMETER num_ctx 8192`; LM Studio: un preset con "System Prompt").
3. Pega SOLO el archivo de la tarea y usa una plantilla (al final).
4. Revisa siempre la salida. En seguridad (cookies, JWT, CSRF) no te fíes del modelo.

---

## FICHA 0 · Reglas del proyecto

```
Proyecto: app web Next.js 16 (App Router) + TypeScript. Alias @terramoda/* = ./src/*.
Cada feature vive en src/features/<feature>/. Responde en español, breve.
Usa SOLO los archivos y nombres que aparecen en estas fichas o en el código que te pego.
Si no sabes algo, di "no lo sé"; no inventes archivos, funciones ni endpoints.
Tests: Vitest. Formato y lint: Biome. Validación de formularios: zod.
Arquitectura hexagonal (auth y onboarding en master): los imports apuntan hacia adentro:
domain <- application <- infrastructure y presentation. Domain no importa nada externo.
Autenticación SIEMPRE en el servidor; los tokens van en cookies HttpOnly, nunca en JS.
```

---

## FICHA 1 · AUTH (hexagonal, solo servidor)

```
Feature auth en src/features/auth/. Capas:
- domain/: tipos puros (session, role, login-result, mfa-challenge, refresh-result).
- application/: puertos (auth.repository, session.store, device.store, token.verifier) y casos de
  uso (login, verify-mfa, change-password, logout, read-session, resolve-session).
- infrastructure/: adaptadores. ecomoda/ = HTTP al backend (ecomoda-auth.repository,
  jose-token.verifier, single-flight-auth.repository); cookies/ = cookie-session.store;
  security/ = firmas HMAC.
- presentation/: Server Actions (login, verify-mfa, change-password, logout), formularios,
  proxy/auth-proxy.ts.
- composition.ts arma los casos de uso (createXUseCase()). server.ts y client.ts son las
  únicas entradas públicas.
Cookies (HttpOnly, SameSite=Strict, __Host- y Secure en producción): tm_access, tm_refresh,
tm_mfa, tm_pwd_change, tm_active (firmada con HMAC, AUTH_SESSION_SECRET), tm_device.
El proxy deja pasar /login, /verify-identity, /change-password, /onboarding. Para el resto,
resolve-session decide: sin sesión -> /login; 8 h absolutas o 5 min inactivo -> terminar;
token válido con más de 60 s -> pasa; si no, refresca con single-flight (una sola promesa por
dispositivo+refresh token, recuerda el resultado 10 s). Si el backend cae y el token aún
vale -> pasa; si no -> 503 con Retry-After.
Login: autenticado -> /, MFA -> /login/mfa, cambio de clave -> /change-password.
El verificador exige RS256, issuer, audience, tid, token_type=user_session; Admin->admin,
User->employee.
```

---

## FICHA 2 · ONBOARDING hexagonal (rama master)

```
Feature onboarding en src/features/onboarding/. Misma estructura por capas que auth.
Flujo: el empleado abre un enlace /onboarding/<token> -> captura biométrica con Incode ->
formulario de datos adicionales -> se crea la cuenta -> /login?notice=onboarding-completed.
- domain/: link-token, onboarding-session, capture-session, additional-data.
- application/: puertos (onboarding.repository, link-token.store, capture.simulator) y casos de
  uso (open-link, read-onboarding-state, start-capture, finish-capture, complete-onboarding,
  simulate-capture).
- infrastructure/: terramoda-core/ (repository HTTP, mapper, schemas zod), cookies/
  (cookie-link-token.store).
- presentation/: handlers de API en /api/onboarding/capture/{session,finish,simulate}
  (comprueban Origin/Sec-Fetch-Site y fallan cerrado), Server Action complete-onboarding,
  additional-data-form, incode-capture, fake-capture, session/require-onboarding-step.
El token del enlace se guarda en la cookie HttpOnly tm_onboarding (SameSite=Lax, 2 h,
__Host- en producción). La visita al enlace (GET) solo lee. El adaptador de captura falso
falla cerrado en producción. Los destinos de redirección son fijos.
Los errores 400/409 del backend se mapean a errores de campo del formulario.
```

---

## FICHA 3 · ONBOARDING simple (rama simple-onboarding)

```
Misma funcionalidad que la ficha 2, pero sin capas hexagonales, todo en el cliente.
src/features/onboarding/:
- services/onboarding.service.ts: request() con fetch a /api/core, ApiError(status, problem),
  getSession, startCapture, finishCapture, completeOnboarding, buildCompletePayload (snake_case).
- hooks/use-onboarding.ts: hooks de React Query (useOnboardingSession, useStartCapture,
  useFinishCapture, useCompleteOnboarding).
- schemas/additional-data.schema.ts: zod del formulario.
- components/: onboarding-providers (QueryClientProvider), onboarding-flow (elige pantalla
  según next_step: capture | provide_missing_data | login), capture-step (Incode),
  additional-data-form (react-hook-form + zodResolver).
Páginas: src/app/(public)/onboarding/layout.tsx y [token]/page.tsx.
El navegador llama a /api/core/*; next.config.ts (rewrites) reenvía a
${TERRAMODA_CORE_URL}/api/v1/* solo 4 endpoints: onboarding/session/:token,
biometrics/start-session, biometrics/finish, onboarding/complete.
Compromiso asumido: el token va en la URL y es visible en JS. Variables de entorno:
TERRAMODA_CORE_URL, NEXT_PUBLIC_INCODE_API_URL.
La autenticación (login) NO se simplifica: sigue siendo la ficha 1.
```

---

## Plantillas de prompt

Cada una: pega la plantilla y debajo el archivo.

**Documentar un archivo**
```
Con la ficha del feature, explica en 5 líneas qué hace este archivo, qué recibe, qué devuelve
y de qué otros archivos depende. Después escribe el comentario JSDoc de cada función exportada.
Archivo:
<pega aquí>
```

**Tests de un caso de uso**
```
Escribe tests con Vitest para este caso de uso. Usa fakes de los puertos (objetos simples con
las mismas funciones), sin mocks de librerías. Cubre: caso feliz, cada error del puerto y cada
rama del switch. Una prueba por línea de "it". No cambies el código original.
Caso de uso:
<pega aquí>
Puertos que usa:
<pega aquí>
```

**Agregar un campo al formulario (rama simple)**
```
Necesito agregar el campo "<nombre>" (<tipo>, <obligatorio u opcional>) al formulario de datos
adicionales. Dime qué cambiar en schemas/additional-data.schema.ts, en buildCompletePayload y
en additional-data-form.tsx. Muestra solo los fragmentos que cambian.
<pega los 3 archivos>
```

**Explicar un error**
```
Este error ocurre al <acción>. Con la ficha del feature, dime en qué capa o archivo probablemente
está la causa y qué debo revisar primero. Lista máximo 3 hipótesis, de la más a la menos probable.
Error:
<pega aquí>
```

**Revisión rápida de arquitectura**
```
Revisa este archivo contra las reglas de la ficha 0: ¿importa algo de una capa más externa?
¿hay lógica de negocio en presentation? Responde con una lista corta; si no hay problemas, di
"sin hallazgos".
<pega aquí>
```

---

## Versión mínima (si solo puedes teclear 6 líneas)

```
App Next.js 16 + TypeScript, alias @terramoda/* = ./src/*. Features en src/features/<x>/.
Auth y onboarding (master) son hexagonales: domain / application (puertos y casos de uso) /
infrastructure (adaptadores) / presentation (acciones, formularios, proxy); imports hacia dentro.
Auth solo en servidor, cookies HttpOnly. Onboarding simple (rama simple-onboarding): services/
+ hooks React Query + componentes, el navegador llama /api/core/* (rewrites a TERRAMODA_CORE_URL).
Responde en español y no inventes archivos.
```
