import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Servicio no disponible",
  robots: { index: false },
};

export default function UnavailablePage() {
  return (
    <section className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Servicio no disponible</h1>
      <p>
        No pudimos continuar con tu registro. Abre de nuevo la liga del mensaje
        en unos minutos.
      </p>
    </section>
  );
}
