import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Liga vencida",
  robots: { index: false },
};

export default function ExpiredLinkPage() {
  return (
    <section className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Esta liga venció</h1>
      <p>Pide que te reenvíen una nueva liga para continuar con tu registro.</p>
    </section>
  );
}
