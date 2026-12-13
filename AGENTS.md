<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Nombres de archivos

1. El archivo se llama como lo que exporta, en kebab-case, con el último término del nombre separado por un punto: `AuthRepository` → `auth.repository.ts`, `LoginUseCase` → `login.use-case.ts`, `CookieSessionStore` → `cookie-session.store.ts`.
2. Un puerto que habla con el backend se llama `*Repository` (no `Gateway`). Su adaptador lleva delante la tecnología: `ecomoda-auth.repository.ts` → `EcomodaAuthRepository`.
3. Los casos de uso son clases con `execute()` en `application/use-cases/<accion>.use-case.ts`.
4. Las pruebas van junto al archivo y se llaman igual más `.test`. Si una prueba crece, se parte en `<archivo>.<tema>.test.ts`.
5. Sin sufijo: tipos del dominio y DTOs (`session.ts`, `login-outcome.ts`), componentes React (`login-form.tsx`), hooks (`use-incode.ts`), archivos especiales de Next y las entradas del feature (`composition.ts`, `server.ts`, `client.ts`).

Para entender un feature, lee primero su `README.md` (por ejemplo `src/features/auth/README.md`).
