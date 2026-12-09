import { LinkNotice } from "@terramoda/features/onboarding/components/link-notice";

// Carpeta ESTÁTICA a propósito: si faltara, "/onboarding/invalid-link" caería en
// la ruta dinámica [token] y se trataría como un token (bucle de redirecciones).
export default function InvalidLinkPage() {
  return (
    <LinkNotice title="Liga no válida">
      Esta liga no es válida. Pide una nueva liga a tu empresa.
    </LinkNotice>
  );
}
