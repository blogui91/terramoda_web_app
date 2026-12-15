import { IncodeOrchestrator } from "@terramoda/features/identity-verification/client";
import { notFound } from "next/navigation";

// Página de PRUEBA del orquestador de Incode. El token de la sesión se genera a
// mano y se pasa por INCODE_SESSION_TOKEN (.env.local); se lee en el servidor, no
// es NEXT_PUBLIC. Solo existe fuera de producción.
export default function OrchestratorPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const token = process.env.INCODE_SESSION_TOKEN?.trim();

  if (!token) {
    return (
      <main className="mx-auto max-w-md px-6 py-16">
        <p role="alert">
          Falta INCODE_SESSION_TOKEN en .env.local. Genera una sesión de Incode,
          pega su token y reinicia el servidor.
        </p>
      </main>
    );
  }

  return <IncodeOrchestrator token={token} />;
}
