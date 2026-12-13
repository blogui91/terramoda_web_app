# Identity verification — Incode Web SDK 2

Copia esta carpeta en `src/features/identity-verification`.

Dependencias: `npm install @incodetech/core @incodetech/web zod client-only`.
Conserva las versiones del SDK que ya validaste en QA.

Configura `NEXT_PUBLIC_INCODE_API_URL` con tu URL QA.

En tu layout existente importa los estilos (verifica los exports de tu versión):
```tsx
import '@incodetech/web/themes/light.css';
import '@incodetech/web/base.css';
import '@incodetech/web/flow/styles.css';
```

En tu página existente:
```tsx
import { IdentityVerification } from '@/features/identity-verification/client';

export default function Page() {
  return <IdentityVerification />;
}
```
Si tu layout ya monta IncodeProvider, utiliza VerificationView directamente en lugar de IdentityVerification.

El endpoint predeterminado es POST /api/identity-verification/session.
Debe devolver { token: string, interviewId: string }. Puedes cambiarlo con la prop endpoint.
No se incluye ningún Route Handler ni proyecto Next.js. No expongas la API key al navegador.

Capas: domain (entidad), application (puertos y casos de uso), infrastructure (adaptadores),
presentation (React y Web Component), composition (inyección de dependencias).
El componente Web Component es un adaptador visual específico de Incode.

Limitaciones: código consolidado de la conversación, no compilado contra tu versión instalada.
Verifica las firmas y exports del SDK, idioma y estilos. No incluye confirmación del resultado,
cancelación remota, limpieza oficial del SDK ni reinicio seguro de sesiones.
onFinish no significa identidad aprobada. El servidor debe confirmar el resultado.
Usa únicamente QA y datos autorizados; no almacenes tokens ni biometría en logs.

## Qué incluye (unificada con el antiguo onboarding)

Esta carpeta ya contiene dos cosas, separadas por capas y por archivo de entrada:

- Captura con Incode: `IncodeProvider`, `IncodeFlow`, `VerificationView`.
- Alta de empleado contra Terramoda Core: liga con token en cookie `HttpOnly`,
  captura (con QR de escritorio y sondeo del avance), formulario de datos adicionales.

Entradas:
- `client.ts`: componentes de React (captura, QR, formulario, SDK).
- `server.ts`: handlers de las rutas `/api/onboarding/*` y las guardas de paso.
- `composition.client.ts`: servicios del navegador (SDK de Incode, llamadas a las rutas BFF de la captura y sondeo del avance).
- `composition.server.ts`: casos de uso del servidor (Core, cookies, origen de la app) y si el simulador de captura está habilitado.

Las URLs públicas siguen siendo `/onboarding/<token>`: son el contrato de la liga que llega por correo.
Variables de entorno: `TERRAMODA_CORE_URL`, `ONBOARDING_APP_URL`, `IDENTITY_PROVIDER` y `NEXT_PUBLIC_INCODE_API_URL` (ver `.env.example`).
