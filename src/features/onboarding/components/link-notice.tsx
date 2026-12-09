import Link from "next/link";
import type { ReactNode } from "react";

// Pantalla simple para liga inválida, vencida o servicio no disponible.
// No consulta a Core: así nunca puede provocar un bucle de redirecciones.
export function LinkNotice({
  title,
  children,
  retry = false,
}: {
  title: string;
  children: ReactNode;
  retry?: boolean;
}) {
  return (
    <main className="mx-auto max-w-lg space-y-3 p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p>{children}</p>
      {retry && (
        <Link href="/onboarding" className="underline">
          Intentar de nuevo
        </Link>
      )}
    </main>
  );
}
