import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Liga no válida",
  robots: { index: false },
};

export default function InvalidLinkPage() {
  return (
    <section className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Esta liga no es válida</h1>
      <p>
        Abre de nuevo la liga completa del mensaje que recibiste. Si el problema
        continúa, pide que te envíen una nueva.
      </p>
    </section>
  );
}
