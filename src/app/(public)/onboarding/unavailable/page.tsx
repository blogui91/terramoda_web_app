import { LinkNotice } from "@terramoda/features/onboarding/components/link-notice";

export default function UnavailablePage() {
  return (
    <LinkNotice title="Servicio no disponible" retry>
      No pudimos continuar por un problema temporal. Intenta de nuevo en unos
      minutos.
    </LinkNotice>
  );
}
