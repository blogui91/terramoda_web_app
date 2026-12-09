import { QRCodeSVG } from "qrcode.react";
import { onboardingLink } from "../server/core";
import { readLinkToken } from "../server/link-cookie";

// Componente de SERVIDOR (sin "use client"): lee el token de la cookie y dibuja el
// QR con la liga del correo. El navegador recibe solo el dibujo, nunca la liga en texto.
export async function HandoffQr() {
  const token = await readLinkToken();

  if (!token) return null;

  return (
    <div className="inline-block rounded-md bg-white p-3">
      <QRCodeSVG
        value={onboardingLink(token)}
        size={224}
        level="M"
        title="Código QR para continuar en tu teléfono"
      />
    </div>
  );
}
